import type { Language, Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { notFound } from '../../utils/errors.js';
import { generateLessonPlan } from '../aiengine/generation.service.js';
import { teachCourse } from './course.service.js';

export async function createLessonPlan(user: AuthUser, courseId: string, request: { topic: string; language: Language; minutes: number }) {
  const course = await teachCourse(user, courseId);
  const { content, provider } = await generateLessonPlan({ ...request, subject: course.subject, form: course.form });
  return prisma.lessonPlan.create({
    data: { courseId, teacherId: user.id, topic: request.topic, language: request.language, source: 'AI', aiProvider: provider, content: content as unknown as Prisma.InputJsonValue },
  });
}

export async function listLessonPlans(user: AuthUser, courseId?: string) {
  if (courseId) await teachCourse(user, courseId);
  return prisma.lessonPlan.findMany({
    where: { courseId, course: { teacherId: user.id } }, orderBy: { createdAt: 'desc' }, include: { course: { select: { title: true, form: true } } },
  });
}

async function ownPlan(user: AuthUser, id: string) {
  const plan = await prisma.lessonPlan.findUnique({ where: { id }, include: { course: { select: { title: true, form: true } } } });
  if (!plan) throw notFound('The lesson plan');
  await teachCourse(user, plan.courseId);
  return plan;
}
export const getLessonPlan = ownPlan;

/** An edit after approval needs a new approval. */
export async function updateLessonPlan(user: AuthUser, id: string, changes: { topic?: string; content?: Prisma.InputJsonValue }) {
  await ownPlan(user, id);
  return prisma.lessonPlan.update({ where: { id }, data: { ...changes, approved: false, approvedAt: null } });
}

/** LessonPlan.approve(). */
export async function approveLessonPlan(user: AuthUser, id: string) {
  await ownPlan(user, id);
  const plan = await prisma.lessonPlan.update({ where: { id }, data: { approved: true, approvedAt: new Date() } });
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'AI_CONTENT_APPROVED', entityType: 'LessonPlan', entityId: id });
  return plan;
}

export async function deleteLessonPlan(user: AuthUser, id: string): Promise<void> {
  await ownPlan(user, id);
  await prisma.lessonPlan.delete({ where: { id } });
}
