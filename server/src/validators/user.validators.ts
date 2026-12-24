import { z } from 'zod';
import { language, tanzanianPhone, text, topics } from './common.js';

const email = z.email().trim().toLowerCase().max(200);
// bcrypt ignores everything after 72 bytes, so longer passwords are refused instead of silently cut.
const password = z.string().min(8, 'Use at least 8 characters').refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 characters');
const person = { fullName: text(120, 2), email, password, language: language.default('EN') };
const joinCode = z.string().trim().toUpperCase().min(4).max(20);
const regNo = z.string().trim().toUpperCase().min(1, 'Required').max(40);
const form = z.coerce.number().int().min(1).max(6);

export const loginSchema = z.object({ email, password: z.string().min(1).max(200) });
export const registerStudentSchema = z.object({ ...person, joinCode, regNo, form, interests: topics.default([]), phone: tanzanianPhone.optional() });
export const registerTeacherSchema = z.object({ ...person, joinCode, subjects: topics.refine((l) => l.length > 0, 'Add at least one subject'), phone: tanzanianPhone.optional() });
export const registerParentSchema = z.object({ ...person, phone: tanzanianPhone });
export const registerSchoolSchema = z.object({
  ...person, schoolName: text(160, 3), region: text(60), district: text(60).optional(), position: text(80), phone: tanzanianPhone,
});
export const profileSchema = z.object({
  fullName: text(120, 2), language, phone: tanzanianPhone.or(z.literal('').transform(() => null)), interests: topics, subjects: topics, position: text(80),
}).partial();
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });

export const linkSchema = z.object({
  schoolCode: joinCode, regNo, linkCode: z.string().trim().toUpperCase().min(4).max(20), relationship: text(40).default('Guardian'),
});
export const adminLinkSchema = z.object({ parentEmail: email, studentId: z.uuid(), relationship: text(40).default('Guardian') });

const base = { fullName: text(120, 2), email, language: language.default('EN'), phone: tanzanianPhone.optional() };
export const createUserSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('STUDENT'), ...base, regNo, form }),
  z.object({ role: z.literal('TEACHER'), ...base, subjects: topics.default([]) }),
  z.object({ role: z.literal('SCHOOL_ADMIN'), ...base, position: text(80) }),
]);
export const listUsersSchema = z.object({
  role: z.enum(['STUDENT', 'TEACHER', 'PARENT', 'SCHOOL_ADMIN']).optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED']).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export const userChangesSchema = z.object({ fullName: text(120, 2), email, form, regNo }).partial();
export const operatorResetSchema = z.object({ email });
export const userStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
export const userRoleSchema = z.object({ role: z.enum(['TEACHER', 'SCHOOL_ADMIN']) });
export const schoolSchema = z.object({ name: text(160, 3), region: text(60), district: text(60).nullable() }).partial();
export const schoolStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
export const searchSchema = z.object({ search: z.string().trim().max(100).optional() });

export type RegisterStudent = z.infer<typeof registerStudentSchema>;
export type RegisterTeacher = z.infer<typeof registerTeacherSchema>;
export type RegisterParent = z.infer<typeof registerParentSchema>;
export type RegisterSchool = z.infer<typeof registerSchoolSchema>;
export type ProfileChanges = z.infer<typeof profileSchema>;
export type CreateUser = z.infer<typeof createUserSchema>;
export type UserChanges = z.infer<typeof userChangesSchema>;
export type ListUsers = z.infer<typeof listUsersSchema>;
export type LinkRequest = z.infer<typeof linkSchema>;
