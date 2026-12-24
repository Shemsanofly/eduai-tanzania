import { prisma } from '../../persistence/prisma.js';
import type { ProfileChanges } from '../../validators/user.validators.js';

/** What a signed-in person may know about their own account. Never includes the password hash. */
export async function getProfile(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true, fullName: true, email: true, role: true, language: true, phone: true, status: true, createdAt: true,
      school: { select: { id: true, name: true, region: true, district: true, code: true } },
      student: { select: { regNo: true, form: true, interests: true, linkCode: true } },
      teacher: { select: { subjects: true } },
      schoolAdmin: { select: { position: true, platformOperator: true } },
    },
  });
  return user;
}

export async function updateProfile(userId: string, changes: ProfileChanges) {
  const { interests, subjects, position, ...account } = changes;
  const { role } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...account,
      ...(role === 'STUDENT' && interests ? { student: { update: { interests } } } : {}),
      ...(role === 'TEACHER' && subjects ? { teacher: { update: { subjects } } } : {}),
      ...(role === 'SCHOOL_ADMIN' && position ? { schoolAdmin: { update: { position } } } : {}),
    },
  });
  return getProfile(userId);
}
