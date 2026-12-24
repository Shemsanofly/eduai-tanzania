import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { signAccessToken } from '../src/utils/tokens.js';
import { answersFor, app, as, classroom, createQuiz, createStudent, prisma, RIGHT } from './helpers.js';
import { getLearningHistory } from '../src/persistence/performance.repository.js';
import { addDays } from '../src/utils/numbers.js';

const nextWeek = () => addDays(new Date(), 7).toISOString();
const question = { type: 'MULTIPLE_CHOICE', text: 'Simplify 3x + 2x', options: ['5x', '6x'], answerKey: '0', explanation: 'Add like terms.', topic: 'Algebra', marks: 2 };
const quizBody = { type: 'QUIZ', title: 'Like terms', topic: 'Algebra', maxAttempts: 1, questions: [question] };

describe('courses', () => {
  it('previews a course a student may join, without its content', async () => {
    const { teacher, student } = await classroom();
    const { body } = await as(teacher).post('/courses', { title: 'Physics', subject: 'Physics', form: 1, topics: ['Forces'] });
    const url = `/courses/${body.course.id}`;
    await as(teacher).post(`${url}/materials`, { type: 'NOTE', title: 'Forces', topic: 'Forces', body: 'Push and pull' });
    const preview = await as(student).get(url);
    expect(preview.status).toBe(200);
    expect(preview.body.course).toMatchObject({ enrolled: false, title: 'Physics', topics: ['Forces'], materials: [], assignments: [] });
    await as(student).post(`${url}/enroll`);
    const inside = (await as(student).get(url)).body.course;
    expect(inside.enrolled).toBe(true);
    expect(inside.materials).toHaveLength(1);
    await as(student).del(`${url}/enroll`);
    await as(teacher).patch(url, { active: false });
    expect((await as(student).get(url)).status).toBe(403);
  });

  it('lets a teacher create, edit and delete an own course', async () => {
    const { teacher } = await classroom();
    const created = await as(teacher).post('/courses', { title: 'Physics', subject: 'Physics', form: 3, description: 'Forces', topics: ['Forces'] });
    expect(created.status).toBe(201);
    const url = `/courses/${created.body.course.id}`;
    expect((await as(teacher).patch(url, { title: 'Physics Form 3' })).body.course.title).toBe('Physics Form 3');
    expect((await as(teacher).del(url)).status).toBe(204);
  });

  it('stops a teacher from managing another teacher\'s course', async () => {
    const { otherTeacher, course } = await classroom();
    const client = as(otherTeacher);
    const quiz = await createQuiz(course.id);
    const attempts = await Promise.all([
      client.get(`/courses/${course.id}`),
      client.patch(`/courses/${course.id}`, { title: 'Taken over' }),
      client.del(`/courses/${course.id}`),
      client.post(`/courses/${course.id}/materials`, { type: 'NOTE', title: 'x', topic: 'Algebra', body: 'x' }),
      client.post(`/courses/${course.id}/assignments`, quizBody),
      client.post(`/courses/${course.id}/quiz-draft`, { topic: 'Algebra', language: 'EN', count: 3 }),
      client.get(`/courses/${course.id}/students`),
      client.get(`/assignments/${quiz.id}`),
      client.get(`/assignments/${quiz.id}/attempts`),
      client.del(`/assignments/${quiz.id}`),
    ]);
    expect(attempts.map((r) => [r.status, r.body.error?.code])).toEqual(attempts.map(() => [403, 'COURSE_NOT_ASSIGNED']));
  });

  it('moves access immediately when the administrator reassigns a course', async () => {
    const { teacher, otherTeacher, admin, course } = await classroom();
    expect((await as(teacher).get(`/courses/${course.id}`)).status).toBe(200);
    await as(admin).patch(`/courses/${course.id}/teacher`, { teacherId: otherTeacher.id }).expect(200);
    expect((await as(teacher).get(`/courses/${course.id}`)).status).toBe(403);
    expect((await as(otherTeacher).get(`/courses/${course.id}`)).status).toBe(200);
  });

  it('refuses to delete a course that holds student results', async () => {
    const { teacher, student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT)).expect(201);
    const response = await as(teacher).del(`/courses/${course.id}`);
    expect([response.status, response.body.error.code]).toEqual([409, 'COURSE_HAS_RESULTS']);
  });

  it('shows a student only courses of their school and form, and enrols them', async () => {
    const { student, course, school, teacher } = await classroom();
    const newcomer = await createStudent(school.id, 1);
    const { course: foreign } = await classroom();
    expect((await as(newcomer).get('/courses')).body.courses).toHaveLength(0);
    expect((await as(newcomer).post(`/courses/${course.id}/enroll`)).body.error.code).toBe('FORM_TOO_LOW');
    expect((await as(student).post(`/courses/${foreign.id}/enroll`)).status).toBe(404);
    const extra = await as(teacher).post('/courses', { title: 'Civics', subject: 'Civics', form: 2, topics: ['Union'] });
    expect((await as(student).post(`/courses/${extra.body.course.id}/enroll`)).status).toBe(201);
    expect((await as(student).get('/courses')).body.courses.filter((c: { enrolled: boolean }) => c.enrolled)).toHaveLength(2);
  });
});

describe('assignments and quizzes', () => {
  it('goes from draft to published and tells enrolled students', async () => {
    const { teacher, student, course } = await classroom();
    const created = await as(teacher).post(`/courses/${course.id}/assignments`, quizBody);
    expect(created.body.assignment).toMatchObject({ published: false, source: 'MANUAL' });
    const url = `/assignments/${created.body.assignment.id}`;
    expect((await as(student).get(url)).status).toBe(404);
    expect((await as(teacher).post(`${url}/publish`, { dueDate: addDays(new Date(), -1).toISOString() })).status).toBe(400);
    expect((await as(teacher).post(`${url}/publish`, { dueDate: nextWeek() })).status).toBe(200);
    expect((await as(student).get(url)).status).toBe(200);
    const inbox = await as(student).get('/notifications');
    expect(inbox.body.notifications[0]).toMatchObject({ type: 'NEW_ASSIGNMENT', readAt: null });
  });

  it('never sends the answer key to a student before they submit', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    const response = await as(student).get(`/assignments/${quiz.id}`);
    expect(response.body.assignment.questions).toHaveLength(4);
    expect(JSON.stringify(response.body)).not.toMatch(/answerKey|explanation/);
  });

  it('validates questions', async () => {
    const { teacher, course } = await classroom();
    const send = (change: object) => as(teacher).post(`/courses/${course.id}/assignments`, { ...quizBody, questions: [{ ...question, ...change }] });
    expect((await send({ answerKey: '7' })).status).toBe(400);
    expect((await send({ options: ['only one'] })).status).toBe(400);
    expect((await send({ type: 'NUMERIC', options: [], answerKey: 'ten' })).status).toBe(400);
    expect((await send({ marks: 0 })).status).toBe(400);
  });

  it('freezes the questions once a student has submitted', async () => {
    const { teacher, student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT)).expect(201);
    const response = await as(teacher).patch(`/assignments/${quiz.id}`, { questions: [question] });
    expect(response.body.error.code).toBe('HAS_ATTEMPTS');
    expect((await as(teacher).del(`/assignments/${quiz.id}`)).body.error.code).toBe('HAS_ATTEMPTS');
  });
});

describe('AI drafts', () => {
  it('moves the due date of published work, tells the students and forgets that it was missed', async () => {
    const { teacher, student, course } = await classroom();
    await prisma.enrollment.updateMany({ where: { courseId: course.id }, data: { createdAt: addDays(new Date(), -7) } });
    const quiz = await createQuiz(course.id, { dueDate: addDays(new Date(), -1) });
    const missed = async () => (await getLearningHistory(student.id, course.id))[0]!.missed.length;
    const told = () => prisma.notification.findMany({ where: { userId: student.id } });
    expect(await missed()).toBe(1);
    const dueDate = nextWeek();
    await as(teacher).post(`/assignments/${quiz.id}/publish`, { dueDate }).expect(200);
    expect((await told()).map((x) => x.titleEn)).toEqual(['New due date']);
    expect(await missed()).toBe(0);
    await as(teacher).post(`/assignments/${quiz.id}/publish`, { dueDate }).expect(200);
    expect(await told()).toHaveLength(1);
  });

  it('generates a labelled quiz draft that cannot be published before approval', async () => {
    const { teacher, course } = await classroom();
    const draft = await as(teacher).post(`/courses/${course.id}/quiz-draft`, { topic: 'Quadratic equations', language: 'EN', count: 4 });
    expect(draft.status).toBe(201);
    expect(draft.body.assignment).toMatchObject({ source: 'AI', aiProvider: 'DEMO', published: false, approvedAt: null });
    expect(draft.body.assignment.questions).toHaveLength(4);
    const url = `/assignments/${draft.body.assignment.id}`;
    expect((await as(teacher).post(`${url}/publish`, { dueDate: nextWeek() })).body.error.code).toBe('NOT_APPROVED');
    await as(teacher).patch(url, { title: 'My version' }).expect(200);
    await as(teacher).post(`${url}/approve`).expect(200);
    await as(teacher).post(`${url}/publish`, { dueDate: nextWeek() }).expect(200);
  });

  it('writes the draft in Kiswahili when asked', async () => {
    const { teacher, course } = await classroom();
    const draft = await as(teacher).post(`/courses/${course.id}/quiz-draft`, { topic: 'Photosynthesis', language: 'SW', count: 3 });
    expect(draft.body.assignment.questions.map((q: { text: string }) => q.text).join(' ')).toMatch(/mimea|usanisinuru|majani/i);
  });

  it('says so when the demonstration bank does not cover the topic', async () => {
    const { teacher, course } = await classroom();
    const draft = await as(teacher).post(`/courses/${course.id}/quiz-draft`, { topic: 'Byzantine numismatics', language: 'EN', count: 3 });
    expect([draft.status, draft.body.error.code]).toEqual([422, 'TOPIC_NOT_IN_DEMO']);
  });

  it('generates, edits and approves a lesson plan', async () => {
    const { teacher, course } = await classroom();
    const plan = await as(teacher).post(`/courses/${course.id}/lesson-plans`, { topic: 'Photosynthesis', language: 'EN', minutes: 80 });
    expect(plan.status).toBe(201);
    expect(plan.body.lessonPlan).toMatchObject({ approved: false, aiProvider: 'DEMO' });
    const content = plan.body.lessonPlan.content;
    expect(content.stages.reduce((sum: number, s: { minutes: number }) => sum + s.minutes, 0)).toBe(80);
    const url = `/lesson-plans/${plan.body.lessonPlan.id}`;
    await as(teacher).patch(url, { content: { ...content, objectives: ['Explain photosynthesis'] } }).expect(200);
    expect((await as(teacher).post(`${url}/approve`)).body.lessonPlan.approved).toBe(true);
  });

  it('is refused without an active subscription', async () => {
    const { teacher, course } = await classroom({ premium: false });
    const draft = await as(teacher).post(`/courses/${course.id}/quiz-draft`, { topic: 'Photosynthesis', language: 'EN', count: 3 });
    expect([draft.status, draft.body.error.code]).toEqual([402, 'PREMIUM_REQUIRED']);
    expect(await prisma.assignment.count({ where: { courseId: course.id } })).toBe(0);
  });
});

describe('deleting a course', () => {
  it('is refused while it holds feedback or alerts families have read', async () => {
    const { student, teacher, course } = await classroom();
    await as(teacher).post('/feedback', { studentId: student.id, courseId: course.id, body: 'Well done.' }).expect(201);
    expect((await as(teacher).del(`/courses/${course.id}`)).body.error.code).toBe('COURSE_HAS_RESULTS');
  });

  it('removes the uploaded files as well', async () => {
    const { teacher, course } = await classroom();
    const sent = await request(app).post(`/api/courses/${course.id}/materials`).set('Authorization', `Bearer ${signAccessToken(teacher.id)}`)
      .field({ type: 'DOCUMENT', title: 'Notes', topic: 'Algebra' }).attach('file', Buffer.from('%PDF-1.4 test'), 'notes.pdf');
    expect(sent.status).toBe(201);
    const { fileUrl } = await prisma.material.findUniqueOrThrow({ where: { id: sent.body.material.id } });
    const file = path.join(env.uploadDir, fileUrl!);
    expect(existsSync(file)).toBe(true);
    await as(teacher).del(`/courses/${course.id}`).expect(204);
    expect(existsSync(file)).toBe(false);
  });

  it('answers a missing file with 404 and a bad range with 416', async () => {
    const { teacher, course } = await classroom();
    const material = await prisma.material.create({ data: { courseId: course.id, type: 'DOCUMENT', title: 'x', topic: 'Algebra', fileUrl: 'gone.pdf', fileName: 'gone.pdf', mimeType: 'application/pdf' } });
    expect((await as(teacher).get(`/materials/${material.id}/file`)).status).toBe(404);
    writeFileSync(path.join(env.uploadDir, `range-${material.id}.pdf`), '%PDF-');
    await prisma.material.update({ where: { id: material.id }, data: { fileUrl: `range-${material.id}.pdf` } });
    expect((await as(teacher).get(`/materials/${material.id}/file`).set('Range', 'bytes=900-')).status).toBe(416);
    await as(teacher).del(`/materials/${material.id}`).expect(204);
  });
});
