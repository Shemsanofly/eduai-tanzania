import type { Language, Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { json } from '../../persistence/stored-lists.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { notFound } from '../../utils/errors.js';
import { generateLessonPlan } from '../aiengine/generation.service.js';
import { teachCourse } from './course.service.js';

/** LessonPlan of the class diagram: a material only the teacher sees. */
const columns = {
  id: true, courseId: true, teacherId: true, topic: true, language: true, content: true, source: true, aiProvider: true, approvedAt: true, createdAt: true, updatedAt: true,
  course: { select: { title: true, form: true } },
} satisfies Prisma.MaterialSelect;
const present = (plan: Prisma.MaterialGetPayload<{ select: typeof columns }>) => ({ ...plan, approved: !!plan.approvedAt });

export async function createLessonPlan(user: AuthUser, courseId: string, request: { topic: string; language: Language; minutes: number }) {
  const course = await teachCourse(user, courseId);
  const { content, provider } = await generateLessonPlan({ ...request, subject: course.subject, form: course.form });
  return present(await prisma.material.create({
    data: { courseId, type: 'LESSON_PLAN', title: request.topic, topic: request.topic, teacherId: user.id, language: request.language, source: 'AI', aiProvider: provider, content: json(content) },
    select: columns,
  }));
}

export async function listLessonPlans(user: AuthUser, courseId?: string) {
  if (courseId) await teachCourse(user, courseId);
  const plans = await prisma.material.findMany({ where: { type: 'LESSON_PLAN', courseId, course: { teacherId: user.id } }, orderBy: { createdAt: 'desc' }, select: columns });
  return plans.map(present);
}

async function ownPlan(user: AuthUser, id: string) {
  const plan = await prisma.material.findFirst({ where: { id, type: 'LESSON_PLAN' }, select: columns });
  if (!plan) throw notFound('The lesson plan');
  await teachCourse(user, plan.courseId);
  return present(plan);
}
export const getLessonPlan = ownPlan;

/** An edit after approval needs a new approval. */
export async function updateLessonPlan(user: AuthUser, id: string, { topic, content }: { topic?: string; content?: Prisma.InputJsonValue }) {
  await ownPlan(user, id);
  return present(await prisma.material.update({ where: { id }, data: { topic, title: topic, content, approvedAt: null }, select: columns }));
}

/** LessonPlan.approve(). */
export async function approveLessonPlan(user: AuthUser, id: string) {
  await ownPlan(user, id);
  const plan = await prisma.material.update({ where: { id }, data: { approvedAt: new Date() }, select: columns });
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'AI_CONTENT_APPROVED', entityType: 'LessonPlan', entityId: id });
  return present(plan);
}

export async function deleteLessonPlan(user: AuthUser, id: string): Promise<void> {
  await ownPlan(user, id);
  await prisma.material.delete({ where: { id } });
}
