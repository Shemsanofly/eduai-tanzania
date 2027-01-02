import { describe, expect, it } from 'vitest';
import { recommendationTransitions } from '../src/services/learning/recommendation.machine.js';
import { expireRecommendations } from '../src/services/learning/recommendation.service.js';
import { activitiesOf } from '../src/persistence/stored-lists.js';
import { nextState } from '../src/utils/state-machine.js';
import { answersFor, as, classroom, createQuiz, prisma } from './helpers.js';

/** Weak in geometry: the student misses both geometry questions. */
async function withPending(options = {}) {
  const room = await classroom(options);
  const material = await prisma.material.create({ data: { courseId: room.course.id, type: 'NOTE', title: 'Shapes', topic: 'Geometry', body: 'x' } });
  const quiz = await createQuiz(room.course.id);
  const attempt = await as(room.student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['1', '0', '9', 'false']));
  const recommendation = await prisma.recommendation.findFirst({ where: { studentId: room.student.id } });
  return { ...room, quiz, material, attempt, recommendation: recommendation! };
}
/** Reviews the plan as the teacher last saw it, which is what the web app sends. */
const review = async (teacher: { id: string }, id: string, input: object) => {
  const seen = await prisma.recommendation.findUniqueOrThrow({ where: { id } });
  return as(teacher).post(`/reviews/recommendations/${id}`, { seenAt: seen.updatedAt, ...input });
};
const mine = (user: { id: string }) => as(user).get('/learning/recommendations').then((r) => r.body.recommendations);

describe('AI recommendation workflow', () => {
  it('is created as pending, explains its evidence and is invisible to the student', async () => {
    const { student, teacher, recommendation, attempt, material } = await withPending();
    expect(attempt.body.recommendation).toEqual({ status: 'PENDING_REVIEW' });
    expect(recommendation).toMatchObject({ status: 'PENDING_REVIEW', weakTopics: ['Geometry'] });
    expect(activitiesOf(recommendation).map((a) => a.kind)).toEqual(expect.arrayContaining(['REVISIT_TOPIC', 'READ_MATERIAL', 'PRACTICE_QUESTIONS']));
    expect(activitiesOf(recommendation).find((a) => a.kind === 'READ_MATERIAL')!.materialId).toBe(material.id);
    expect(await mine(student)).toEqual([]);
    expect((await as(teacher).get('/reviews/recommendations')).body.recommendations[0]).toMatchObject({ id: recommendation.id, evidence: expect.any(Object) });
    expect((await as(teacher).get('/notifications')).body.notifications.map((n: { type: string }) => n.type)).toContain('RECOMMENDATION_REVIEW');
  });

  it('is published and the student told when the assigned teacher approves', async () => {
    const { student, teacher, recommendation } = await withPending();
    const reviewed = await review(teacher, recommendation.id, { decision: 'APPROVED' });
    expect(reviewed.body.recommendation.status).toBe('PUBLISHED');
    expect(await mine(student)).toHaveLength(1);
    expect((await as(student).get('/notifications')).body.notifications[0].type).toBe('RECOMMENDATION_PUBLISHED');
    const trail = await prisma.auditLog.findMany({ where: { entityId: recommendation.id }, orderBy: { createdAt: 'asc' } });
    expect(trail.map((entry) => (entry.detail as { to: string }).to)).toEqual(['GENERATED', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED']);
    expect((await review(teacher, recommendation.id, { decision: 'APPROVED' })).status).toBe(409);
  });

  it('needs a reason to be rejected, stores it and never reaches the student', async () => {
    const { student, teacher, recommendation } = await withPending();
    expect((await review(teacher, recommendation.id, { decision: 'REJECTED', reason: '  ' })).status).toBe(400);
    const rejected = await review(teacher, recommendation.id, { decision: 'REJECTED', reason: 'We cover this next week.' });
    expect(rejected.body.recommendation).toMatchObject({ status: 'REJECTED', reason: 'We cover this next week.' });
    expect(await mine(student)).toEqual([]);
    expect(await prisma.recommendation.findUniqueOrThrow({ where: { id: recommendation.id } })).toMatchObject({ decision: 'REJECTED', reviewedById: teacher.id, reviewedAt: expect.any(Date) });
  });

  it('cannot be reviewed or read by a teacher of another course', async () => {
    const { otherTeacher, recommendation } = await withPending();
    expect((await review(otherTeacher, recommendation.id, { decision: 'APPROVED' })).status).toBe(403);
    expect((await as(otherTeacher).get('/reviews/recommendations')).body.recommendations).toEqual([]);
  });

  it('keeps the teacher\'s edit when it is published', async () => {
    const { student, teacher, recommendation } = await withPending();
    await as(teacher).patch(`/reviews/recommendations/${recommendation.id}`, { content: 'Start with triangles.', seenAt: recommendation.updatedAt }).expect(200);
    await review(teacher, recommendation.id, { decision: 'APPROVED' });
    expect((await mine(student))[0].content).toBe('Start with triangles.');
  });

  it('is completed only when every activity is done', async () => {
    const { student, teacher, recommendation } = await withPending();
    await review(teacher, recommendation.id, { decision: 'APPROVED' });
    let last;
    for (const activity of activitiesOf(recommendation)) {
      expect((await mine(student))[0].status).toBe('PUBLISHED');
      last = await as(student).post(`/learning/recommendations/${recommendation.id}/activities/${activity.id}/complete`);
    }
    expect(last!.body.recommendation.status).toBe('COMPLETED');
  });

  it('expires thirty days after publication', async () => {
    const { student, teacher, recommendation } = await withPending();
    await review(teacher, recommendation.id, { decision: 'APPROVED' });
    await prisma.recommendation.update({ where: { id: recommendation.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expireRecommendations();
    expect((await mine(student))[0].status).toBe('EXPIRED');
  });

  it('is not generated without a premium subscription, but the quiz still works', async () => {
    const { attempt, recommendation } = await withPending({ premium: false });
    expect(attempt.status).toBe(201);
    expect(attempt.body.recommendation).toEqual({ status: 'PREMIUM_REQUIRED' });
    expect(recommendation).toBeNull();
  });

  it('allows only the transitions in the UML state machine', () => {
    const step = (from: never, event: never) => nextState('Recommendation', recommendationTransitions, from, event);
    expect(step('GENERATED' as never, 'submit' as never)).toBe('PENDING_REVIEW');
    expect(() => step('GENERATED' as never, 'publish' as never)).toThrow();
    expect(() => step('PENDING_REVIEW' as never, 'publish' as never)).toThrow();
    expect(() => step('REJECTED' as never, 'approve' as never)).toThrow();
  });

  it('cannot be approved from an old screen after newer results changed it', async () => {
    const { student, teacher, quiz, recommendation } = await withPending();
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['0', '1', '9', 'false'])).expect(201);
    const old = { seenAt: recommendation.updatedAt };
    const approve = await as(teacher).post(`/reviews/recommendations/${recommendation.id}`, { decision: 'APPROVED', ...old });
    expect(approve.status).toBe(409);
    expect(approve.body.error.code).toBe('PLAN_CHANGED');
    expect((await as(teacher).patch(`/reviews/recommendations/${recommendation.id}`, { content: 'x', ...old })).body.error.code).toBe('PLAN_CHANGED');
    expect((await as(teacher).post(`/reviews/recommendations/${recommendation.id}`, { decision: 'APPROVED' })).status).toBe(400);
    expect(await mine(student)).toEqual([]);
    expect((await review(teacher, recommendation.id, { decision: 'APPROVED' })).status).toBe(200);
  });

  it('is completed when the last activities are ticked at the same moment', async () => {
    const { student, teacher, recommendation } = await withPending();
    await review(teacher, recommendation.id, { decision: 'APPROVED' });
    await Promise.all(activitiesOf(recommendation).map((a) => as(student).post(`/learning/recommendations/${recommendation.id}/activities/${a.id}/complete`)));
    expect((await mine(student))[0].status).toBe('COMPLETED');
  });

  it('cannot be worked on after its end, even before the scheduled job', async () => {
    const { student, teacher, recommendation } = await withPending();
    await review(teacher, recommendation.id, { decision: 'APPROVED' });
    await prisma.recommendation.update({ where: { id: recommendation.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const late = await as(student).post(`/learning/recommendations/${recommendation.id}/activities/${activitiesOf(recommendation)[0]!.id}/complete`);
    expect(late.status).toBe(409);
  });
});
