import { prisma } from '../../persistence/prisma.js';
import { roleDetails } from '../../persistence/user.repository.js';
import type { ProfileChanges } from '../../validators/user.validators.js';

/** What a signed-in person may know about their own account. Never includes the password hash. */
export async function getProfile(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true, fullName: true, email: true, role: true, language: true, phone: true, status: true, createdAt: true,
      school: { select: { id: true, name: true, region: true, district: true, code: true } },
      regNo: true, form: true, interests: true, linkCode: true, subjects: true, position: true, platformOperator: true,
    },
  });
  return roleDetails(user);
}

export async function updateProfile(userId: string, changes: ProfileChanges) {
  const { interests, subjects, position, ...account } = changes;
  const { role } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...account,
      ...(role === 'STUDENT' && interests ? { interests } : {}),
      ...(role === 'TEACHER' && subjects ? { subjects } : {}),
      ...(role === 'SCHOOL_ADMIN' && position ? { position } : {}),
    },
  });
  return getProfile(userId);
}
