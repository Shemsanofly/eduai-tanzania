import { describe, expect, it } from 'vitest';
import { json, newQuestions } from '../src/persistence/stored-lists.js';
import { addDays } from '../src/utils/numbers.js';
import { answersFor, as, classroom, createQuiz, createStudent, prisma, RIGHT } from './helpers.js';

describe('taking a quiz', () => {
  it('grades objective answers automatically and keeps the performance record', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    const response = await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['1', '2', ' 25.0 ', 'true']));
    expect(response.status).toBe(201);
    expect(response.body.attempt).toMatchObject({ status: 'GRADED', score: 75, marksAwarded: 3, marksTotal: 4 });
    expect(response.body.attempt.answers.map((a: { correct: boolean }) => a.correct)).toEqual([true, false, true, true]);
    const record = await prisma.enrollment.findUniqueOrThrow({ where: { studentId_courseId: { studentId: student.id, courseId: course.id } } });
    expect(record.average).toBe(75);
    expect(record.riskLevel).not.toBe('NOT_ASSESSED');
  });

  it('counts missing answers as wrong and refuses answers to other questions', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    const other = await createQuiz(course.id);
    expect((await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(other, RIGHT))).status).toBe(400);
    const empty = await as(student).post(`/assignments/${quiz.id}/attempts`, { answers: [] });
    expect(empty.body.attempt.score).toBe(0);
  });

  it('enforces the number of attempts, even when two arrive together', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id, { maxAttempts: 1 });
    const send = () => as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT));
    const results = await Promise.all([send(), send(), send()]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect((await send()).body.error.code).toBe('NO_ATTEMPTS_LEFT');
    expect(await prisma.quizAttempt.count({ where: { assignmentId: quiz.id } })).toBe(1);
  });

  it('refuses late work and students who are not enrolled', async () => {
    const { student, course, school } = await classroom();
    const late = await createQuiz(course.id, { dueDate: addDays(new Date(), -1) });
    expect((await as(student).post(`/assignments/${late.id}/attempts`, answersFor(late, RIGHT))).body.error.code).toBe('PAST_DUE');
    const open = await createQuiz(course.id);
    const outsider = await createStudent(school.id);
    expect((await as(outsider).post(`/assignments/${open.id}/attempts`, answersFor(open, RIGHT))).status).toBe(403);
  });

  it('sends written answers to the teacher, who marks them and tells the student', async () => {
    const { student, teacher, otherTeacher, course } = await classroom();
    const questions = newQuestions([
      { type: 'TRUE_FALSE', text: '2 is prime', answerKey: 'true', topic: 'Algebra' },
      { type: 'WRITTEN', text: 'Explain why.', topic: 'Algebra', marks: 4 },
    ]);
    const work = { ...(await createQuiz(course.id, { type: 'ASSIGNMENT', maxAttempts: 1, questions: json(questions) })), questions };
    const sent = await as(student).post(`/assignments/${work.id}/attempts`, answersFor(work, ['true', 'It has two factors.']));
    expect(sent.body.attempt).toMatchObject({ status: 'SUBMITTED', score: null });
    const written = sent.body.attempt.answers[1].id;
    const url = `/attempts/${sent.body.attempt.id}/mark`;
    expect((await as(otherTeacher).post(url, { marks: [{ answerId: written, marksAwarded: 3 }] })).status).toBe(403);
    expect((await as(teacher).post(url, { marks: [{ answerId: written, marksAwarded: 9 }] })).status).toBe(400);
    const marked = await as(teacher).post(url, { marks: [{ answerId: written, marksAwarded: 3 }], note: 'Good. Add an example.' });
    expect(marked.body.attempt).toMatchObject({ status: 'GRADED', score: 80, teacherNote: 'Good. Add an example.' });
    expect((await as(student).get('/notifications')).body.notifications.map((n: { type: string }) => n.type)).toContain('WORK_MARKED');
  });

  it('hides an attempt from other students', async () => {
    const { student, course, school } = await classroom();
    const quiz = await createQuiz(course.id);
    const sent = await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT));
    const other = await createStudent(school.id);
    expect((await as(other).get(`/attempts/${sent.body.attempt.id}`)).status).toBe(404);
  });

  it('keeps the right answers back while the student can still try again', async () => {
    const { student, teacher, course } = await classroom();
    const quiz = await createQuiz(course.id, { maxAttempts: 2 });
    const first = await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['0', '2', '9', 'false']));
    expect(first.body.attempt.answersHidden).toBe(true);
    const id = first.body.attempt.id;
    for (const body of [first.body, (await as(student).get(`/attempts/${id}`)).body]) expect(JSON.stringify(body)).not.toMatch(/answerKey|explanation/);
    const practise = () => as(student).post('/learning/practice/check', { answers: [{ questionId: quiz.questions[0]!.id, response: '0' }] });
    expect((await practise()).status).toBe(403);
    expect((await as(student).get(`/learning/practice?courseId=${course.id}&topic=Algebra`)).body.questions).toEqual([]);
    expect((await as(teacher).get(`/attempts/${id}`)).body.attempt.answers[1].question.answerKey).toBe('0');

    const last = await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT));
    expect(last.body.attempt).toMatchObject({ answersHidden: false });
    expect(last.body.attempt.answers[1].question.answerKey).toBe('0');
    expect((await practise()).status).toBe(200);
  });

  it('shows the right answers once the due date has passed', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id, { maxAttempts: 3 });
    const sent = await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, []));
    await prisma.assignment.update({ where: { id: quiz.id }, data: { dueDate: addDays(new Date(), -1) } });
    expect((await as(student).get(`/attempts/${sent.body.attempt.id}`)).body.attempt.answers[0].question.answerKey).toBe('1');
  });
});

describe('progress and history', () => {
  it('tracks materials and work, and shows topic mastery', async () => {
    const { student, course } = await classroom();
    const material = await prisma.material.create({ data: { courseId: course.id, type: 'NOTE', title: 'Algebra', topic: 'Algebra', body: 'x' } });
    const quiz = await createQuiz(course.id);
    await as(student).post(`/materials/${material.id}/progress`, { completed: true }).expect(200);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['1', '0', '9', 'false'])).expect(201);
    const history = await as(student).get('/learning/performance');
    const entry = history.body.courses[0];
    expect(entry).toMatchObject({ progress: 100, average: 50 });
    expect(entry.topics).toEqual(expect.arrayContaining([
      expect.objectContaining({ topic: 'Algebra', mastery: 100 }), expect.objectContaining({ topic: 'Geometry', mastery: 0 }),
    ]));
    expect(history.body.attempts).toHaveLength(1);
    const dashboard = await as(student).get('/learning/dashboard');
    expect(dashboard.body).toMatchObject({ stats: { courses: 1, average: 50 } });
  });

  it('offers practice only from questions the student has already answered', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id, { maxAttempts: 1 });
    const url = `/learning/practice?courseId=${course.id}&topic=Algebra`;
    expect((await as(student).get(url)).body.questions).toHaveLength(0);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT));
    const practice = await as(student).get(url);
    expect(practice.body.questions).toHaveLength(2);
    expect(JSON.stringify(practice.body)).not.toContain('answerKey');
    const check = await as(student).post('/learning/practice/check', { answers: [{ questionId: quiz.questions[0]!.id, response: '1' }] });
    expect(check.body.results[0]).toMatchObject({ correct: true, answerKey: '1' });
    const unseen = await createQuiz(course.id);
    expect((await as(student).post('/learning/practice/check', { answers: [{ questionId: unseen.questions[0]!.id, response: '1' }] })).status).toBe(403);
  });
});

describe('a student who joins late', () => {
  it('is not measured against work that closed before they came', async () => {
    const { school, course } = await classroom();
    const old = await createQuiz(course.id, { dueDate: addDays(new Date(), -10) });
    const open = await createQuiz(course.id);
    const late = await createStudent(school.id);
    await as(late).post(`/courses/${course.id}/enroll`).expect(201);
    await as(late).post(`/assignments/${open.id}/attempts`, answersFor(open, RIGHT)).expect(201);
    const [entry] = (await as(late).get('/learning/performance')).body.courses;
    expect(entry).toMatchObject({ assignmentsTotal: 1, assignmentsDone: 1, progress: 100, missed: [] });
    expect(old.id).toBeTruthy();
  });

  it('is not listed as needing attention after leaving the course', async () => {
    const { student, teacher, course } = await classroom();
    await createQuiz(course.id, { dueDate: addDays(new Date(), 1) });
    await prisma.enrollment.updateMany({ where: { studentId: student.id }, data: { createdAt: addDays(new Date(), -20) } });
    await prisma.assignment.updateMany({ where: { courseId: course.id }, data: { dueDate: addDays(new Date(), -1) } });
    await as(teacher).post('/alerts/scan').expect(200);
    const before = (await as(teacher).get('/learning/dashboard')).body;
    expect(before.needsAttention[0]).toMatchObject({ studentId: student.id, average: null });
    await as(student).del(`/courses/${course.id}/enroll`).expect(204);
    const after = (await as(teacher).get('/learning/dashboard')).body;
    expect(after.needsAttention).toEqual([]);
    expect(after.stats.pendingAlerts).toBe(0);
  });
});
