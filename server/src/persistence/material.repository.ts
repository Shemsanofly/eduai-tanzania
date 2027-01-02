import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from './prisma.js';

/** Lesson plans share this table and are for the teacher alone. Every query for what students read needs this condition. */
export const forStudents = { type: { not: 'LESSON_PLAN' } } satisfies Prisma.MaterialWhereInput;

/** Columns only a lesson plan uses. */
export const lessonPlanColumns = { teacherId: true, language: true, content: true, source: true, aiProvider: true, approvedAt: true } satisfies Prisma.MaterialOmit;

/**
 * Notes that an enrolled student has opened a material, or sets whether it is completed.
 * One statement, so two materials opened at the same moment are both kept.
 */
export async function recordProgress(studentId: string, material: { id: string; courseId: string }, completed?: boolean): Promise<void> {
  const now = new Date().toISOString();
  const opened = JSON.stringify({ openedAt: now, completedAt: null });
  const change = completed === undefined ? '{}' : JSON.stringify({ completedAt: completed ? now : null });
  await prisma.$executeRaw`
    UPDATE "Enrollment"
    SET "materialProgress" = "materialProgress" || jsonb_build_object(${material.id}::text, coalesce("materialProgress" -> ${material.id}::text, ${opened}::jsonb) || ${change}::jsonb)
    WHERE "studentId" = ${studentId}::uuid AND "courseId" = ${material.courseId}::uuid`;
}
