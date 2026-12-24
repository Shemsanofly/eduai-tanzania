import type { Language, Role } from '../generated/prisma/client.js';
import { prisma } from './prisma.js';

export interface AuthUser {
  id: string;
  role: Role;
  fullName: string;
  language: Language;
  schoolId: string | null;
  platformOperator: boolean;
}

/** Null when the account or its school is missing, pending or suspended. */
export async function findActiveUser(userId: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true, role: true, fullName: true, language: true, schoolId: true, status: true,
      school: { select: { status: true } },
      schoolAdmin: { select: { platformOperator: true } },
    },
  });
  if (!user || user.status !== 'ACTIVE' || user.school?.status === 'SUSPENDED') return null;
  return {
    id: user.id, role: user.role, fullName: user.fullName, language: user.language, schoolId: user.schoolId,
    // The administrator record outlives a change of role, so the role is checked as well.
    platformOperator: user.role === 'SCHOOL_ADMIN' && (user.schoolAdmin?.platformOperator ?? false),
  };
}
