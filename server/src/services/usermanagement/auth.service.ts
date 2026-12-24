import bcrypt from 'bcrypt';
import { env } from '../../config/env.js';
import type { School } from '../../generated/prisma/client.js';
import { isUniqueViolation, prisma } from '../../persistence/prisma.js';
import { audit } from '../../utils/audit.js';
import { randomCode } from '../../utils/codes.js';
import { badRequest, conflict, forbidden, unauthorized } from '../../utils/errors.js';
import { publish } from '../../utils/events.js';
import type { RegisterParent, RegisterSchool, RegisterStudent, RegisterTeacher } from '../../validators/user.validators.js';
import { endAllSessions } from './session.service.js';

const BCRYPT_ROUNDS = env.isTest ? 4 : 12;
export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

/** Compared when the email is unknown, so that both cases take the same time. */
const decoyHash = bcrypt.hashSync(randomCode(20), BCRYPT_ROUNDS);

/** Sequence messages 1 to 3: login, authenticate, findUser. Returns the user id. */
export async function authenticate(email: string, password: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { email }, include: { school: { select: { status: true } } } });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? decoyHash);
  if (!user || !matches) throw unauthorized('LOGIN_FAILED', 'The email or password is not correct.');
  // Only someone who knows the password learns the state of the account.
  if (user.status === 'PENDING') throw forbidden('ACCOUNT_PENDING', 'Your school has not approved this account yet.');
  if (user.status === 'SUSPENDED') throw forbidden('ACCOUNT_SUSPENDED', 'This account is suspended. Contact your school.');
  if (user.school?.status === 'SUSPENDED') throw forbidden('SCHOOL_SUSPENDED', 'This school is suspended on EduAI Tanzania.');
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'SIGNED_IN', entityType: 'User', entityId: user.id });
  return user.id;
}

async function schoolByJoinCode(joinCode: string): Promise<School> {
  const school = await prisma.school.findUnique({ where: { joinCode } });
  if (!school || school.status !== 'ACTIVE') throw badRequest('SCHOOL_CODE_UNKNOWN', 'No school uses this code. Ask your school office.');
  return school;
}

/** Turns the unique-index errors of a registration into answers a person can act on. */
export async function creatingAccount<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    if (/regNo/.test(JSON.stringify(error))) throw conflict('REG_NO_IN_USE', 'A student with this registration number already exists.');
    throw conflict('EMAIL_IN_USE', 'An account with this email already exists.');
  }
}

/** Business rule 1: a student is always registered under a school. */
export async function registerStudent(input: RegisterStudent): Promise<string> {
  const school = await schoolByJoinCode(input.joinCode);
  const passwordHash = await hashPassword(input.password);
  const user = await creatingAccount(() =>
    prisma.user.create({
      data: {
        fullName: input.fullName, email: input.email, passwordHash, language: input.language, phone: input.phone, role: 'STUDENT', schoolId: school.id, lastLoginAt: new Date(),
        student: { create: { schoolId: school.id, regNo: input.regNo, form: input.form, interests: input.interests, linkCode: randomCode(8) } },
      },
    }));
  await audit({ schoolId: school.id, actorId: user.id, action: 'USER_REGISTERED', entityType: 'User', entityId: user.id, detail: { role: 'STUDENT' } });
  return user.id;
}

/** Teachers see student records, so the account waits for the school administrator. */
export async function registerTeacher(input: RegisterTeacher): Promise<void> {
  const school = await schoolByJoinCode(input.joinCode);
  const passwordHash = await hashPassword(input.password);
  const user = await creatingAccount(() =>
    prisma.user.create({
      data: {
        fullName: input.fullName, email: input.email, passwordHash, language: input.language, phone: input.phone, role: 'TEACHER', status: 'PENDING',
        schoolId: school.id, teacher: { create: { subjects: input.subjects } },
      },
    }));
  await audit({ schoolId: school.id, actorId: user.id, action: 'USER_REGISTERED', entityType: 'User', entityId: user.id, detail: { role: 'TEACHER' } });
  await publish('account.teacherWaiting', { userId: user.id, schoolId: school.id });
}

export async function registerParent(input: RegisterParent): Promise<string> {
  const passwordHash = await hashPassword(input.password);
  const user = await creatingAccount(() =>
    prisma.user.create({
      data: { fullName: input.fullName, email: input.email, passwordHash, language: input.language, phone: input.phone, role: 'PARENT', lastLoginAt: new Date(), parent: { create: {} } },
    }));
  await audit({ actorId: user.id, action: 'USER_REGISTERED', entityType: 'User', entityId: user.id, detail: { role: 'PARENT' } });
  return user.id;
}

export async function registerSchool(input: RegisterSchool): Promise<string> {
  const passwordHash = await hashPassword(input.password);
  const user = await creatingAccount(() =>
    prisma.user.create({
      data: {
        fullName: input.fullName, email: input.email, passwordHash, language: input.language, phone: input.phone, role: 'SCHOOL_ADMIN', lastLoginAt: new Date(),
        school: { create: { name: input.schoolName, region: input.region, district: input.district, code: randomCode(6), joinCode: randomCode(8) } },
        schoolAdmin: { create: { position: input.position } },
      },
    }));
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'SCHOOL_REGISTERED', entityType: 'School', entityId: user.schoolId ?? undefined });
  return user.id;
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw badRequest('PASSWORD_WRONG', 'The current password is not correct.');
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  await endAllSessions(userId);
  await audit({ schoolId: user.schoolId, actorId: userId, action: 'PASSWORD_CHANGED', entityType: 'User', entityId: userId });
}
