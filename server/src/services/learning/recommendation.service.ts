import type { Prisma, RecStatus } from '../../generated/prisma/client.js';
import { checkAssignment } from '../../persistence/access.repository.js';
import { forStudents } from '../../persistence/material.repository.js';
import { prisma, type Transaction } from '../../persistence/prisma.js';
import { activitiesOf, json } from '../../persistence/stored-lists.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';
import { publish } from '../../utils/events.js';
import { addDays } from '../../utils/numbers.js';
import { nextState } from '../../utils/state-machine.js';
import { EXPIRES_AFTER_DAYS, recommendationTransitions, type RecommendationEvent } from './recommendation.machine.js';

const detail = {
  course: { select: { id: true, title: true, teacherId: true } },
  student: { select: { id: true, regNo: true, form: true, fullName: true } },
  reviewedBy: { select: { fullName: true } },
} satisfies Prisma.RecommendationInclude;

/** Puts the material or the work behind each step. One that has been deleted since is null, and the step stays. */
async function withSteps(list: Prisma.RecommendationGetPayload<{ include: typeof detail }>[]) {
  const steps = list.flatMap(activitiesOf);
  const ids = (key: 'materialId' | 'assignmentId') => ({ id: { in: steps.flatMap((step) => step[key] ?? []) } });
  const [materials, assignments] = await Promise.all([
    prisma.material.findMany({ where: { ...ids('materialId'), ...forStudents }, select: { id: true, title: true, type: true } }),
    prisma.assignment.findMany({ where: ids('assignmentId'), select: { id: true, title: true, dueDate: true } }),
  ]);
  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));
  const [material, assignment] = [byId(materials), byId(assignments)];
  return list.map(({ student: { id, fullName, ...student }, ...rec }) => ({
    ...rec, student: { userId: id, ...student, user: { fullName } },
    activities: activitiesOf(rec).map((step) => ({ ...step, material: material.get(step.materialId ?? '') ?? null, assignment: assignment.get(step.assignmentId ?? '') ?? null })),
  }));
}
const withStepsOf = async (id: string) => (await withSteps([await prisma.recommendation.findUniqueOrThrow({ where: { id }, include: detail })]))[0]!;

/** Moves the state along one arrow of the diagram and records it. The condition on `from` makes concurrent reviews safe. */
async function fire(tx: Transaction, rec: { id: string; status: RecStatus; updatedAt?: Date }, event: RecommendationEvent, by: { id: string | null; schoolId: string | null }, data: Prisma.RecommendationUncheckedUpdateManyInput = {}): Promise<RecStatus> {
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

export async function listForReview(teacherId: string, which: 'PENDING' | 'DECIDED') {
  return withSteps(await prisma.recommendation.findMany({
    where: { course: { teacherId }, status: which === 'PENDING' ? 'PENDING_REVIEW' : { notIn: ['PENDING_REVIEW', 'GENERATED'] } },
    orderBy: { updatedAt: which === 'PENDING' ? 'asc' : 'desc' }, take: 100, include: detail,
  }));
}

/** PendingReview --edit / save changes--> PendingReview */
export async function editRecommendation(user: AuthUser, id: string, content: string, seenAt: Date) {
  const rec = await reviewable(user, id, seenAt);
  await prisma.$transaction((tx) => fire(tx, rec, 'edit', user, { content, editedAt: new Date() }));
  return withStepsOf(id);
}

/** Sequence messages 13 to 16: reviewRecommendation(decision), updateStatus(PUBLISHED) or updateStatus(REJECTED, reason), notifyStudent. */
export async function reviewRecommendation(user: AuthUser, id: string, input: { decision: 'APPROVED' | 'REJECTED'; reason?: string; content?: string; seenAt?: Date }) {
  const rec = await reviewable(user, id, input.seenAt);
  const now = new Date();
  const review = { decision: input.decision, reason: input.reason, reviewedById: user.id, reviewedAt: now };
  await prisma.$transaction(async (tx) => {
    if (input.decision === 'REJECTED') {
      await fire(tx, rec, 'reject', user, review);
    } else {
      const status = await fire(tx, rec, 'approve', user, { ...review, ...(input.content && input.content !== rec.content ? { content: input.content, editedAt: now } : {}) });
      await fire(tx, { id, status }, 'publish', user, { publishedAt: now, expiresAt: addDays(now, EXPIRES_AFTER_DAYS) });
    }
  });
  if (input.decision === 'APPROVED') await publish('recommendation.published', { recommendationId: id });
  return withStepsOf(id);
}

const VISIBLE: RecStatus[] = ['PUBLISHED', 'COMPLETED', 'EXPIRED'];

/** What a student may see: published work only, without the engine's evidence or the teacher's notes. */
export async function myRecommendations(studentId: string) {
  const list = await withSteps(await prisma.recommendation.findMany({ where: { studentId, status: { in: VISIBLE } }, orderBy: { publishedAt: 'desc' }, include: detail }));
  return list.map(({ evidence: _e, decision: _d, reason: _r, reviewedById: _i, reviewedBy, reviewedAt: _a, student: _s, ...rec }) => ({ ...rec, approvedBy: reviewedBy?.fullName ?? null }));
}

/** Published --studentFinishes [all activities done]--> Completed */
export async function completeActivity(user: AuthUser, recommendationId: string, activityId: string) {
  await prisma.$transaction(async (tx) => {
    // Without the lock, two activities ticked together would each still see the other one open.
    await tx.$queryRaw`SELECT id FROM "Recommendation" WHERE id = ${recommendationId}::uuid FOR UPDATE`;
    const rec = await tx.recommendation.findFirst({ where: { id: recommendationId, studentId: user.id, status: { in: VISIBLE } } });
    const steps = rec ? activitiesOf(rec) : [];
    const step = steps.find((a) => a.id === activityId);
    if (!rec || !step) throw notFound('The activity');
    if (rec.status !== 'PUBLISHED' || (rec.expiresAt && rec.expiresAt < new Date())) throw conflict('INVALID_TRANSITION', 'This study plan is already closed.');
    step.completedAt ??= new Date().toISOString();
    const { updatedAt } = await tx.recommendation.update({ where: { id: recommendationId }, data: { activities: json(steps) } });
    if (steps.every((a) => a.completedAt)) await fire(tx, { ...rec, updatedAt }, 'studentFinishes', user, { completedAt: new Date() });
  });
  return (await myRecommendations(user.id)).find((rec) => rec.id === recommendationId)!;
}

/** The scheduled "after(30 days)" event. */
export async function expireRecommendations(): Promise<number> {
  const due = await prisma.recommendation.findMany({ where: { status: 'PUBLISHED', expiresAt: { lt: new Date() } }, include: { course: { select: { schoolId: true } } } });
  for (const rec of due) await prisma.$transaction((tx) => fire(tx, rec, 'expire', { id: null, schoolId: rec.course.schoolId }));
  return due.length;
}
