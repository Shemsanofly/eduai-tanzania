import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { audit } from '../../utils/audit.js';
import { randomCode } from '../../utils/codes.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { publish } from '../../utils/events.js';
import { DAY_MS } from '../../utils/numbers.js';
import type { CreateUser, ListUsers, UserChanges } from '../../validators/user.validators.js';
import { creatingAccount, hashPassword } from './auth.service.js';
import { endAllSessions } from './session.service.js';

const PAGE_SIZE = 25;

/** Users of this school, plus parents linked to one of its students. */
const inSchool = (schoolId: string): Prisma.UserWhereInput => ({
  OR: [{ schoolId }, { role: 'PARENT', parent: { links: { some: { student: { schoolId } } } } }],
});

export async function listUsers(schoolId: string, filter: ListUsers) {
  const where: Prisma.UserWhereInput = {
    AND: [
      inSchool(schoolId),
      { role: filter.role, status: filter.status },
      filter.search
        ? { OR: [
            { fullName: { contains: filter.search, mode: 'insensitive' } },
            { email: { contains: filter.search, mode: 'insensitive' } },
            { student: { regNo: { contains: filter.search, mode: 'insensitive' } } },
          ] }
        : {},
    ],
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
      skip: (filter.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, fullName: true, email: true, phone: true, role: true, status: true, language: true, lastLoginAt: true, createdAt: true,
        student: { select: { regNo: true, form: true, linkCode: true } },
        teacher: { select: { subjects: true, _count: { select: { courses: true } } } },
        schoolAdmin: { select: { position: true } },
      },
    }),
  ]);
  return { users, total, page: filter.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function createUser(adminId: string, schoolId: string, input: CreateUser) {
  const temporaryPassword = `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`;
  const passwordHash = await hashPassword(temporaryPassword);
  const user = await creatingAccount(() =>
    prisma.user.create({
      data: {
        fullName: input.fullName, email: input.email, passwordHash, language: input.language, phone: input.phone, role: input.role, schoolId,
        ...(input.role === 'STUDENT' ? { student: { create: { schoolId, regNo: input.regNo, form: input.form, linkCode: randomCode(8) } } } : {}),
        ...(input.role === 'TEACHER' ? { teacher: { create: { subjects: input.subjects } } } : {}),
        ...(input.role === 'SCHOOL_ADMIN' ? { schoolAdmin: { create: { position: input.position } } } : {}),
      },
      select: { id: true, fullName: true, email: true, role: true },
    }));
  await audit({ schoolId, actorId: adminId, action: 'USER_CREATED', entityType: 'User', entityId: user.id, detail: { role: input.role } });
  return { user, temporaryPassword };
}

/** Only accounts that belong to the school. A linked parent belongs to no school, so an administrator cannot change them. */
async function ownUser(adminId: string, schoolId: string, userId: string) {
  const user = await prisma.user.findFirst({ where: { id: userId, schoolId }, include: { schoolAdmin: true } });
  if (!user) throw notFound('The user');
  if (user.id === adminId) throw conflict('OWN_ACCOUNT', 'You cannot change your own access. Ask another administrator.');
  if (user.role === 'SCHOOL_ADMIN' && user.schoolAdmin?.platformOperator && !(await isOperator(adminId))) {
    throw forbidden('OPERATOR_ACCOUNT', 'Only EduAI platform staff can change this account.');
  }
  return user;
}
const isOperator = async (userId: string) => (await prisma.schoolAdmin.count({ where: { userId, platformOperator: true, user: { role: 'SCHOOL_ADMIN' } } })) > 0;

/** Corrects what was typed wrong at registration, or moves a student up a form. */
export async function updateUser(adminId: string, schoolId: string, userId: string, { fullName, email, form, regNo }: UserChanges) {
  const before = await prisma.user.findFirst({ where: { id: userId, schoolId }, include: { student: true } });
  if (!before) throw notFound('The user');
  if (userId !== adminId) await ownUser(adminId, schoolId, userId);
  if (!before.student && (form !== undefined || regNo !== undefined)) throw badRequest('VALIDATION_FAILED', 'Only students have a form and a registration number.');
  const user = await creatingAccount(() =>
    prisma.user.update({
      where: { id: userId }, data: { fullName, email, ...(before.student ? { student: { update: { form, regNo } } } : {}) },
      select: { id: true, fullName: true, email: true, student: { select: { form: true, regNo: true } } },
    }));
  await audit({ schoolId, actorId: adminId, action: 'USER_UPDATED', entityType: 'User', entityId: userId, detail: { from: { fullName: before.fullName, email: before.email, form: before.student?.form, regNo: before.student?.regNo } } });
  return user;
}

export async function setUserStatus(adminId: string, schoolId: string, userId: string, status: 'ACTIVE' | 'SUSPENDED') {
  const before = await ownUser(adminId, schoolId, userId);
  const user = await prisma.user.update({ where: { id: userId }, data: { status }, select: { id: true, fullName: true, status: true } });
  if (status === 'SUSPENDED') await endAllSessions(userId);
  await audit({ schoolId, actorId: adminId, action: 'USER_STATUS_CHANGED', entityType: 'User', entityId: userId, detail: { from: before.status, to: status } });
  if (before.status === 'PENDING' && status === 'ACTIVE') await publish('account.approved', { userId });
  return user;
}

/** Students and parents keep their role: their records depend on it. Staff can move between teaching and administration. */
export async function setUserRole(adminId: string, schoolId: string, userId: string, role: 'TEACHER' | 'SCHOOL_ADMIN') {
  const before = await ownUser(adminId, schoolId, userId);
  if (before.role !== 'TEACHER' && before.role !== 'SCHOOL_ADMIN') throw conflict('ROLE_FIXED', 'Only staff accounts can change role.');
  if (role === 'SCHOOL_ADMIN' && (await prisma.course.count({ where: { teacherId: userId } }))) {
    throw conflict('TEACHER_HAS_COURSES', 'Reassign this teacher\'s courses first.');
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      role,
      ...(role === 'TEACHER'
        ? { teacher: { connectOrCreate: { where: { userId }, create: {} } }, ...(before.schoolAdmin ? { schoolAdmin: { update: { platformOperator: false } } } : {}) }
        : { schoolAdmin: { connectOrCreate: { where: { userId }, create: { position: 'Administrator' } } } }),
    },
    select: { id: true, fullName: true, role: true },
  });
  await audit({ schoolId, actorId: adminId, action: 'USER_ROLE_CHANGED', entityType: 'User', entityId: userId, detail: { from: before.role, to: role } });
  return user;
}

/** For the school's own accounts, and for parents whose children are all in this school. */
export async function resetPassword(adminId: string, schoolId: string, userId: string): Promise<string> {
  const links = await prisma.parentStudentLink.findMany({ where: { parentId: userId }, select: { student: { select: { schoolId: true } } } });
  if (!links.some((link) => link.student.schoolId === schoolId)) await ownUser(adminId, schoolId, userId);
  // Whoever sets the password can sign in, and must not see a child of another school that way.
  else if (links.some((link) => link.student.schoolId !== schoolId)) {
    throw conflict('PARENT_SHARED', 'This parent also has a child in another school. Ask EduAI support to reset the password.');
  }
  return newPassword(adminId, schoolId, userId);
}

/** EduAI support helps the people no school administrator can: the only administrator of a school, and parents. */
export async function resetPasswordAsOperator(operatorId: string, email: string): Promise<string> {
  const user = await prisma.user.findFirst({ where: { email, role: { in: ['SCHOOL_ADMIN', 'PARENT'] } } });
  if (!user) throw notFound('The account');
  if (user.id === operatorId) throw conflict('OWN_ACCOUNT', 'Change your own password under Profile.');
  return newPassword(operatorId, user.schoolId, user.id);
}

async function newPassword(actorId: string, schoolId: string | null, userId: string): Promise<string> {
  const temporaryPassword = `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`;
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(temporaryPassword) } });
  await endAllSessions(userId);
  await audit({ schoolId, actorId, action: 'PASSWORD_RESET', entityType: 'User', entityId: userId });
  return temporaryPassword;
}

export const getSchool = (schoolId: string) => prisma.school.findUniqueOrThrow({ where: { id: schoolId } });

export async function updateSchool(adminId: string, schoolId: string, changes: Prisma.SchoolUpdateInput) {
  const school = await prisma.school.update({ where: { id: schoolId }, data: changes });
  await audit({ schoolId, actorId: adminId, action: 'SCHOOL_UPDATED', entityType: 'School', entityId: schoolId });
  return school;
}

export const renewJoinCode = (adminId: string, schoolId: string) => updateSchool(adminId, schoolId, { joinCode: randomCode(8) });

export async function auditTrail(schoolId: string, page: number) {
  const where = { schoolId };
  const [total, entries] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, action: true, entityType: true, entityId: true, detail: true, createdAt: true, actor: { select: { fullName: true, role: true } } },
    }),
  ]);
  return { entries, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Tanzania has no summer time, so its day always starts three hours before the UTC day. */
const TANZANIA_MS = 3 * 3_600_000;
const dayOf = (date: Date) => new Date(date.getTime() + TANZANIA_MS).toISOString().slice(0, 10);

/** Counts per day for the last `days` days, from the records people actually left. */
export async function usageStatistics(schoolId: string, days = 14) {
  const midnight = new Date(`${dayOf(new Date())}T00:00:00Z`).getTime() - TANZANIA_MS;
  const since = new Date(midnight - (days - 1) * DAY_MS);
  const [actions, attempts, tutor, materials] = await Promise.all([
    prisma.auditLog.findMany({ where: { schoolId, actor: { schoolId }, createdAt: { gte: since } }, select: { createdAt: true, actorId: true } }),
    prisma.quizAttempt.findMany({ where: { student: { schoolId }, submittedAt: { gte: since } }, select: { submittedAt: true, studentId: true } }),
    prisma.chatMessage.findMany({ where: { sender: 'STUDENT', conversation: { student: { schoolId } }, createdAt: { gte: since } }, select: { createdAt: true, conversation: { select: { studentId: true } } } }),
    prisma.materialProgress.findMany({ where: { student: { schoolId }, openedAt: { gte: since } }, select: { openedAt: true, studentId: true } }),
  ]);
  // A session stays open for days, so signing in alone would miss most of the people who used the platform.
  const seen = [
    ...actions.map((a) => ({ at: a.createdAt, who: a.actorId })), ...attempts.map((a) => ({ at: a.submittedAt, who: a.studentId })),
    ...tutor.map((m) => ({ at: m.createdAt, who: m.conversation.studentId })), ...materials.map((m) => ({ at: m.openedAt, who: m.studentId })),
  ].map(({ at, who }) => ({ day: dayOf(at), who }));
  const count = (dates: Date[], day: string) => dates.filter((date) => dayOf(date) === day).length;
  return Array.from({ length: days }, (_, index) => {
    const day = dayOf(new Date(since.getTime() + index * DAY_MS));
    return {
      day,
      activeUsers: new Set(seen.filter((s) => s.day === day).map((s) => s.who)).size,
      submissions: count(attempts.map((a) => a.submittedAt), day),
      tutorQuestions: count(tutor.map((m) => m.createdAt), day),
      materialsOpened: count(materials.map((m) => m.openedAt), day),
    };
  });
}

// ───────────── Schools participating in the platform (EduAI staff only) ─────────────

/** Counts only. Platform staff never receive student records. */
export async function listSchools(search = '') {
  const schools = await prisma.school.findMany({
    where: search
      ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { code: { contains: search, mode: 'insensitive' } }, { region: { contains: search, mode: 'insensitive' } }] }
      : {},
    orderBy: { name: 'asc' },
    take: 100,
    include: {
      _count: { select: { students: true, courses: true } },
      users: { where: { role: 'TEACHER', status: 'ACTIVE' }, select: { id: true } },
      subscriptions: { where: { status: 'ACTIVE', expiry: { gt: new Date() } }, select: { expiry: true } },
    },
  });
  return schools.map((school) => ({
    id: school.id, name: school.name, region: school.region, district: school.district, code: school.code, status: school.status, createdAt: school.createdAt,
    students: school._count.students, courses: school._count.courses, teachers: school.users.length,
    premium: school.subscriptions.length > 0, premiumUntil: school.subscriptions[0]?.expiry ?? null,
  }));
}

export async function setSchoolStatus(operator: { id: string; schoolId: string | null }, schoolId: string, status: 'ACTIVE' | 'SUSPENDED') {
  if (operator.schoolId === schoolId) throw conflict('OWN_ACCOUNT', 'You cannot suspend your own organisation.');
  if (!(await prisma.school.count({ where: { id: schoolId } }))) throw notFound('The school');
  const school = await prisma.school.update({ where: { id: schoolId }, data: { status }, select: { id: true, name: true, status: true } });
  await audit({ schoolId, actorId: operator.id, action: 'SCHOOL_STATUS_CHANGED', entityType: 'School', entityId: schoolId, detail: { to: status } });
  return school;
}
