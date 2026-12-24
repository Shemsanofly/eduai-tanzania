import type { Prisma, RecStatus } from '../../generated/prisma/client.js';
import { checkAssignment } from '../../persistence/access.repository.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';
import { publish } from '../../utils/events.js';
import { addDays } from '../../utils/numbers.js';
import { nextState } from '../../utils/state-machine.js';
import { EXPIRES_AFTER_DAYS, recommendationTransitions, type RecommendationEvent } from './recommendation.machine.js';

const detail = {
  course: { select: { id: true, title: true, teacherId: true } },
  student: { select: { userId: true, regNo: true, form: true, user: { select: { fullName: true } } } },
  activities: { orderBy: { position: 'asc' }, include: { material: { select: { id: true, title: true, type: true } }, assignment: { select: { id: true, title: true, dueDate: true } } } },
  reviews: { orderBy: { createdAt: 'desc' }, include: { teacher: { select: { user: { select: { fullName: true } } } } } },
} satisfies Prisma.RecommendationInclude;

/** Moves the state along one arrow of the diagram and records it. The condition on `from` makes concurrent reviews safe. */
async function fire(tx: Prisma.TransactionClient, rec: { id: string; status: RecStatus; updatedAt?: Date }, event: RecommendationEvent, by: { id: string | null; schoolId: string | null }, data: Prisma.RecommendationUpdateManyMutationInput = {}): Promise<RecStatus> {
  const to = nextState('Recommendation', recommendationTransitions, rec.status, event);
  const { count } = await tx.recommendation.updateMany({ where: { id: rec.id, status: rec.status, updatedAt: rec.updatedAt }, data: { ...data, status: to } });
  if (!count) throw conflict('INVALID_TRANSITION', 'Someone else has just changed this recommendation.');
  await audit({ schoolId: by.schoolId, actorId: by.id, action: 'RECOMMENDATION_STATE', entityType: 'Recommendation', entityId: rec.id, detail: { from: rec.status, to, event } }, tx);
  return to;
}

/** Guard on the "approve" arrow: [teacher assigned to course]. The teacher must also have read the text as it is now. */
async function reviewable(user: AuthUser, id: string, seenAt?: Date) {
  const rec = await prisma.recommendation.findFirst({ where: { id, course: { schoolId: user.schoolId! } } });
  if (!rec) throw notFound('The recommendation');
  if (!(await checkAssignment(user.id, rec.courseId))) throw forbidden('COURSE_NOT_ASSIGNED', 'This course is assigned to another teacher.');
  if (rec.status === 'PENDING_REVIEW' && seenAt && seenAt.getTime() !== rec.updatedAt.getTime()) {
    throw conflict('PLAN_CHANGED', 'New results have changed this study plan. Read it again before you decide.');
  }
  return rec;
}

export function listForReview(teacherId: string, which: 'PENDING' | 'DECIDED') {
  return prisma.recommendation.findMany({
    where: { course: { teacherId }, status: which === 'PENDING' ? 'PENDING_REVIEW' : { notIn: ['PENDING_REVIEW', 'GENERATED'] } },
    orderBy: { updatedAt: which === 'PENDING' ? 'asc' : 'desc' }, take: 100, include: detail,
  });
}

/** PendingReview --edit / save changes--> PendingReview */
export async function editRecommendation(user: AuthUser, id: string, content: string, seenAt: Date) {
  const rec = await reviewable(user, id, seenAt);
  await prisma.$transaction((tx) => fire(tx, rec, 'edit', user, { content, editedAt: new Date() }));
  return prisma.recommendation.findUniqueOrThrow({ where: { id }, include: detail });
}

/** Sequence messages 13 to 16: reviewRecommendation(decision), updateStatus(PUBLISHED) or updateStatus(REJECTED, reason), notifyStudent. */
export async function reviewRecommendation(user: AuthUser, id: string, input: { decision: 'APPROVED' | 'REJECTED'; reason?: string; content?: string; seenAt?: Date }) {
  const rec = await reviewable(user, id, input.seenAt);
  await prisma.$transaction(async (tx) => {
    if (input.decision === 'REJECTED') {
      await fire(tx, rec, 'reject', user, { reason: input.reason });
    } else {
      const status = await fire(tx, rec, 'approve', user, input.content && input.content !== rec.content ? { content: input.content, editedAt: new Date() } : {});
      const now = new Date();
      await fire(tx, { id, status }, 'publish', user, { publishedAt: now, expiresAt: addDays(now, EXPIRES_AFTER_DAYS) });
    }
    await tx.teacherReview.create({ data: { teacherId: user.id, recommendationId: id, decision: input.decision, reason: input.reason } });
  });
  if (input.decision === 'APPROVED') await publish('recommendation.published', { recommendationId: id });
  return prisma.recommendation.findUniqueOrThrow({ where: { id }, include: detail });
}

const VISIBLE: RecStatus[] = ['PUBLISHED', 'COMPLETED', 'EXPIRED'];

/** What a student may see: published work only, without the engine's evidence or earlier reviews. */
export async function myRecommendations(studentId: string) {
  const list = await prisma.recommendation.findMany({ where: { studentId, status: { in: VISIBLE } }, orderBy: { publishedAt: 'desc' }, include: detail });
  return list.map(({ evidence: _e, reviews, reason: _r, student: _s, ...rec }) => ({ ...rec, approvedBy: reviews[0]?.teacher.user.fullName ?? null }));
}

/** Published --studentFinishes [all activities done]--> Completed */
export async function completeActivity(user: AuthUser, recommendationId: string, activityId: string) {
  await prisma.$transaction(async (tx) => {
    // Without the lock, two activities ticked together would each still see the other one open.
    await tx.$queryRaw`SELECT id FROM "Recommendation" WHERE id = ${recommendationId}::uuid FOR UPDATE`;
    const rec = await tx.recommendation.findFirst({ where: { id: recommendationId, studentId: user.id, status: { in: VISIBLE } }, include: { activities: true } });
    if (!rec || !rec.activities.some((a) => a.id === activityId)) throw notFound('The activity');
    if (rec.status !== 'PUBLISHED' || (rec.expiresAt && rec.expiresAt < new Date())) throw conflict('INVALID_TRANSITION', 'This study plan is already closed.');
    await tx.recommendationActivity.updateMany({ where: { id: activityId, completedAt: null }, data: { completedAt: new Date() } });
    const left = await tx.recommendationActivity.count({ where: { recommendationId, completedAt: null } });
    if (!left) await fire(tx, rec, 'studentFinishes', user, { completedAt: new Date() });
  });
  return (await myRecommendations(user.id)).find((rec) => rec.id === recommendationId)!;
}

/** The scheduled "after(30 days)" event. */
export async function expireRecommendations(): Promise<number> {
  const due = await prisma.recommendation.findMany({ where: { status: 'PUBLISHED', expiresAt: { lt: new Date() } }, include: { course: { select: { schoolId: true } } } });
  for (const rec of due) await prisma.$transaction((tx) => fire(tx, rec, 'expire', { id: null, schoolId: rec.course.schoolId }));
  return due.length;
}
