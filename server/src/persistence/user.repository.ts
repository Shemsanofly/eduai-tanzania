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
      platformOperator: true, school: { select: { status: true } },
    },
  });
  if (!user || user.status !== 'ACTIVE' || user.school?.status === 'SUSPENDED') return null;
  const { status: _status, school: _school, ...active } = user;
  return active;
}

interface RoleColumns {
  role: Role;
  regNo: string | null;
  form: number | null;
  linkCode: string | null;
  interests?: string[];
  subjects: string[];
  position: string | null;
  platformOperator?: boolean;
  _count?: { courses: number };
}

/** One row holds the details of every role. This hands out only those of the role the person has, grouped as in the class diagram. */
export function roleDetails<T extends RoleColumns>({ regNo, form, linkCode, interests, subjects, position, platformOperator, _count, ...user }: T) {
  return {
    ...user,
    student: user.role === 'STUDENT' ? { regNo: regNo!, form: form!, interests, linkCode: linkCode! } : null,
    teacher: user.role === 'TEACHER' ? { subjects, _count } : null,
    schoolAdmin: user.role === 'SCHOOL_ADMIN' ? { position: position ?? '', platformOperator } : null,
  };
}
