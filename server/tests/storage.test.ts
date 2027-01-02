import { describe, expect, it } from 'vitest';
import { activitiesOf, answersOf, json, newQuestions, progressOf, questionsOf } from '../src/persistence/stored-lists.js';
import { anonymous, answersFor, as, classroom, createParent, createQuiz, createStudent, enrol, link, PASSWORD, prisma, RIGHT } from './helpers.js';

/** Each table holds several classes of the class diagram. These tests check that they never mix. */
const note = (courseId: string, title: string) => prisma.material.create({ data: { courseId, type: 'NOTE', title, topic: 'Geometry', body: 'x' } });
const progressIn = async (studentId: string, courseId: string) =>
  progressOf(await prisma.enrollment.findUniqueOrThrow({ where: { studentId_courseId: { studentId, courseId } }, select: { materialProgress: true } }));

describe('the database', () => {
  it('has fifteen tables', async () => {
    const tables = await prisma.$queryRaw<{ name: string }[]>`SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> '_prisma_migrations' ORDER BY 1`;
    expect(tables.map((t) => t.name)).toEqual([
      'Alert', 'Assignment', 'AuditLog', 'Course', 'Enrollment', 'Material', 'Message', 'Notification', 'ParentStudentLink', 'Payment', 'QuizAttempt', 'Recommendation', 'School', 'Subscription', 'User',
    ]);
  });

  it('requires the details of a student and refuses a person in the wrong role', async () => {
    const { school, student, teacher, course } = await classroom();
    const parent = await createParent();
    const account = { fullName: 'X', email: `x-${school.id}@test.tz`, passwordHash: 'x', schoolId: school.id };
    await expect(prisma.user.create({ data: { ...account, role: 'STUDENT' } })).rejects.toThrow(/User_student_details/);
    await expect(prisma.user.update({ where: { id: teacher.id }, data: { platformOperator: true } })).rejects.toThrow(/User_operator_is_admin/);
    await expect(enrol(teacher.id, course.id)).rejects.toThrow(/only a student/);
    await expect(prisma.course.update({ where: { id: course.id }, data: { teacherId: student.id } })).rejects.toThrow(/only a teacher/);
    await expect(link(student.id, parent.id)).rejects.toThrow(/a parent and a student/);
  });

  it('refuses a review with only half of its details', async () => {
    const { student, teacher, course } = await classroom();
    const alert = { studentId: student.id, courseId: course.id, type: 'AT_RISK', message: 'x', messageSw: 'x', evidence: {} } as const;
    await expect(prisma.alert.create({ data: { ...alert, decision: 'APPROVED', reviewedById: teacher.id } })).rejects.toThrow(/Alert_review/);
  });
});

describe('questions and answers', () => {
  it('sends a student no answer key before the work is done', async () => {
    const { student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    const pages = await Promise.all([`/courses/${course.id}`, '/courses', '/learning/dashboard', '/learning/performance', `/assignments/${quiz.id}`].map((url) => as(student).get(url).expect(200)));
    for (const page of pages) expect(JSON.stringify(page.body)).not.toMatch(/answerKey|explanation/);
    expect(pages[0]!.body.course.assignments[0]).toMatchObject({ id: quiz.id, questionCount: 4 });
  });

  it('refuses an answer to a question the assignment does not have', async () => {
    const { student, course } = await classroom();
    const [quiz, other] = [await createQuiz(course.id), await createQuiz(course.id)];
    const answers = json([{ questionId: other.questions[0]!.id, response: '1', correct: true, marksAwarded: 1 }]);
    await expect(prisma.quizAttempt.create({ data: { studentId: student.id, assignmentId: quiz.id, attemptNumber: 1, status: 'GRADED', score: 100, marksAwarded: 1, marksTotal: 1, answers } })).rejects.toThrow(/belongs to no question/);
  });

  it('keeps the questions as they were once a student has answered them', async () => {
    const { student, teacher, course } = await classroom();
    const quiz = await createQuiz(course.id);
    const change = () => prisma.assignment.update({ where: { id: quiz.id }, data: { questions: json(newQuestions([{ type: 'NUMERIC', text: '1 + 1', answerKey: '2', topic: 'Algebra' }])) } });
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT)).expect(201);
    await expect(change()).rejects.toThrow(/already answered/);
    await as(teacher).patch(`/assignments/${quiz.id}`, { title: 'A new title' }).expect(200);
    expect(questionsOf(await prisma.assignment.findUniqueOrThrow({ where: { id: quiz.id }, select: { questions: true } }))).toEqual(quiz.questions);
  });

  it('never saves answers to questions that a teacher replaces at the same moment', async () => {
    const { student, teacher, course } = await classroom();
    for (let round = 0; round < 5; round += 1) {
      const quiz = await createQuiz(course.id);
      await Promise.all([
        as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT)),
        as(teacher).patch(`/assignments/${quiz.id}`, { questions: [{ type: 'NUMERIC', text: '1 + 1', options: [], answerKey: '2', explanation: '', topic: 'Algebra', marks: 1 }] }),
      ]);
      const after = await prisma.assignment.findUniqueOrThrow({ where: { id: quiz.id }, select: { questions: true, attempts: { select: { answers: true } } } });
      const ids = questionsOf(after).map((q) => q.id);
      for (const attempt of after.attempts) expect(answersOf(attempt).map((a) => a.questionId)).toEqual(ids);
    }
  });
});

describe('lesson plans beside materials', () => {
  async function withPlan() {
    const room = await classroom();
    const material = await note(room.course.id, 'Shapes');
    const plan = (await as(room.teacher).post(`/courses/${room.course.id}/lesson-plans`, { topic: 'Photosynthesis', language: 'EN', minutes: 80 }).expect(201)).body.lessonPlan;
    return { ...room, material, plan };
  }

  it('hides them from students everywhere', async () => {
    const { student, course, material, plan } = await withPlan();
    const page = await as(student).get(`/courses/${course.id}`);
    expect(page.body.course.materials.map((m: { id: string }) => m.id)).toEqual([material.id]);
    expect((await as(student).get('/courses')).body.courses[0].materials).toBe(1);
    expect((await as(student).get('/learning/performance')).body.courses[0].materialsTotal).toBe(1);
    const tries = await Promise.all([
      as(student).get(`/materials/${plan.id}`), as(student).get(`/materials/${plan.id}/file`), as(student).post(`/materials/${plan.id}/progress`, { completed: true }),
    ]);
    expect(tries.map((r) => r.status)).toEqual([404, 404, 404]);
    expect(await progressIn(student.id, course.id)).toEqual({});
  });

  it('opens a material only as a material, and a plan only as a plan', async () => {
    const { teacher, material, plan } = await withPlan();
    const wrong = await Promise.all([
      as(teacher).get(`/lesson-plans/${material.id}`), as(teacher).del(`/lesson-plans/${material.id}`), as(teacher).patch(`/materials/${plan.id}`, { title: 'x' }), as(teacher).del(`/materials/${plan.id}`),
    ]);
    expect(wrong.map((r) => r.status)).toEqual([404, 404, 404, 404]);
    expect((await as(teacher).get('/lesson-plans')).body.lessonPlans.map((p: { id: string }) => p.id)).toEqual([plan.id]);
  });
});

describe('reading progress', () => {
  it('keeps every material that is opened at the same moment', async () => {
    const { student, course } = await classroom();
    const materials = await Promise.all(['A', 'B', 'C', 'D'].map((title) => note(course.id, title)));
    await Promise.all(materials.map((m) => as(student).get(`/materials/${m.id}`).expect(200)));
    expect(Object.keys(await progressIn(student.id, course.id)).sort()).toEqual(materials.map((m) => m.id).sort());
  });

  it('remembers when a material was opened while it is ticked and unticked', async () => {
    const { student, course } = await classroom();
    const { id } = await note(course.id, 'A');
    await as(student).get(`/materials/${id}`).expect(200);
    const { openedAt } = (await progressIn(student.id, course.id))[id]!;
    await as(student).post(`/materials/${id}/progress`, { completed: true });
    await as(student).get(`/materials/${id}`).expect(200);
    expect((await progressIn(student.id, course.id))[id]).toEqual({ openedAt, completedAt: expect.any(String) });
    await as(student).post(`/materials/${id}/progress`, { completed: false });
    expect((await progressIn(student.id, course.id))[id]).toEqual({ openedAt, completedAt: null });
  });
});

describe('the three kinds of message', () => {
  async function talking() {
    const room = await classroom();
    const parent = await createParent();
    await link(parent.id, room.student.id);
    const pair = { studentId: room.student.id, teacherId: room.teacher.id, parentId: parent.id };
    return { ...room, parent, pair };
  }

  it('are kept apart', async () => {
    const { student, teacher, parent, course, pair } = await talking();
    const thread = (await as(parent).post('/messages', { ...pair, body: 'How is she?' }).expect(201)).body.thread.id;
    await as(teacher).post('/feedback', { studentId: student.id, courseId: course.id, body: 'Well done.' }).expect(201);
    const tutor = (await as(student).post('/tutor/ask', { question: 'What is density?', language: 'EN' }).expect(201)).body.conversation.id;
    const feedback = (await prisma.message.findFirstOrThrow({ where: { studentId: student.id, kind: 'FEEDBACK' } })).id;

    for (const person of [teacher, parent]) {
      expect((await as(person).get('/messages/threads')).body.threads.map((t: { id: string }) => t.id)).toEqual([thread]);
      for (const id of [tutor, feedback]) {
        expect((await as(person).get(`/messages/threads/${id}`)).status).toBe(404);
        expect((await as(person).post(`/messages/threads/${id}`, { body: 'x' })).status).toBe(404);
      }
    }
    expect((await as(student).get('/tutor/conversations')).body.conversations.map((c: { id: string }) => c.id)).toEqual([tutor]);
    for (const id of [thread, feedback]) {
      expect((await as(student).get(`/tutor/conversations/${id}`)).status).toBe(404);
      expect((await as(student).del(`/tutor/conversations/${id}`)).status).toBe(404);
      expect((await as(student).post('/tutor/ask', { question: 'And mass?', language: 'EN', conversationId: id })).status).toBe(404);
    }
    expect((await as(student).get('/learning/feedback')).body.feedback).toHaveLength(1);
  });

  it('go together when a student deletes a conversation with the tutor, and the others stay', async () => {
    const { student } = await talking();
    const ask = async (question: string, conversationId?: string) => (await as(student).post('/tutor/ask', { question, language: 'EN', conversationId }).expect(201)).body.conversation.id as string;
    const [first, second] = [await ask('What is density?'), await ask('What is photosynthesis?')];
    expect(await ask('And mass?', first)).toBe(first);
    expect((await as(student).get(`/tutor/conversations/${first}`)).body.conversation).toMatchObject({ title: 'What is density?', messages: [{ sender: 'STUDENT' }, { sender: 'TUTOR' }, { sender: 'STUDENT' }, { sender: 'TUTOR' }] });
    await as(student).del(`/tutor/conversations/${first}`).expect(204);
    expect((await prisma.message.findMany({ where: { studentId: student.id } })).map((m) => m.conversationId)).toEqual([second, second]);
  });

  it('start one conversation when both people write first at the same moment', async () => {
    const { teacher, parent, pair } = await talking();
    const sent = await Promise.all([parent, teacher, parent, teacher].map((person) => as(person).post('/messages', { ...pair, body: 'Hello' })));
    expect(sent.map((r) => r.status)).toEqual([201, 201, 201, 201]);
    expect(new Set(sent.map((r) => r.body.thread.id)).size).toBe(1);
    const [thread] = (await as(parent).get('/messages/threads')).body.threads;
    expect(thread).toMatchObject({ lastMessage: 'Hello', unread: 2 });
    expect((await as(parent).get(`/messages/threads/${thread.id}`)).body.thread.messages).toHaveLength(4);
  });
});

describe('study plan steps', () => {
  it('stay in the plan when their material is deleted', async () => {
    const { student, teacher, course } = await classroom();
    const material = await note(course.id, 'Shapes');
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['1', '0', '9', 'false'])).expect(201);
    const plan = await prisma.recommendation.findFirstOrThrow({ where: { studentId: student.id } });
    await as(teacher).post(`/reviews/recommendations/${plan.id}`, { decision: 'APPROVED', seenAt: plan.updatedAt }).expect(200);
    const steps = async () => (await as(student).get('/learning/recommendations')).body.recommendations[0].activities as { materialId: string | null; material: object | null }[];
    expect((await steps()).find((s) => s.materialId === material.id)!.material).toMatchObject({ title: 'Shapes' });
    await as(teacher).del(`/materials/${material.id}`).expect(204);
    expect(await steps()).toHaveLength(activitiesOf(plan).length);
    expect((await steps()).find((s) => s.materialId === material.id)!.material).toBeNull();
  });

  it('show the student who approved them, and not what the teacher wrote for the record', async () => {
    const { student, teacher, course } = await classroom();
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['1', '0', '9', 'false'])).expect(201);
    const plan = await prisma.recommendation.findFirstOrThrow({ where: { studentId: student.id } });
    await as(teacher).post(`/reviews/recommendations/${plan.id}`, { decision: 'APPROVED', reason: 'Only for the record', seenAt: plan.updatedAt }).expect(200);
    const page = await as(student).get('/learning/recommendations');
    expect(page.body.recommendations[0].approvedBy).toBe(teacher.fullName);
    expect(JSON.stringify(page.body)).not.toMatch(/Only for the record|evidence|reviewedBy/);
  });
});

describe('private columns', () => {
  it('never leave the server with a person or a payment', async () => {
    const { admin, student } = await classroom({ premium: false });
    await anonymous.post('/api/auth/login').send({ email: student.email, password: PASSWORD }).expect(200);
    await as(admin).post('/subscriptions', { planCode: 'MONTHLY', provider: 'MPESA', phone: '0754123456' }).expect(201);
    const pages = await Promise.all(['/admin/users', '/admin/school', '/payments', '/subscriptions/current', '/admin/overview'].map((url) => as(admin).get(url).expect(200)));
    for (const page of [...pages, await as(student).get('/auth/me')]) expect(JSON.stringify(page.body)).not.toMatch(/tokenHash|passwordHash|"sessions"|sandboxState|sandboxPaid|termReports/);
  });

  it('keep two sign-ins apart and let two tabs refresh together', async () => {
    const { school } = await classroom();
    const student = await createStudent(school.id);
    const signIn = async () => ((await anonymous.post('/api/auth/login').send({ email: student.email, password: PASSWORD }).expect(200)).headers['set-cookie'] as unknown as string[])[0]!;
    const refresh = (cookie: string) => anonymous.post('/api/auth/refresh').set('Cookie', cookie);
    const [phone, laptop] = [await signIn(), await signIn()];
    expect((await Promise.all([refresh(phone), refresh(phone), refresh(laptop)])).map((r) => r.status)).toEqual([200, 200, 200]);
    await anonymous.post('/api/auth/logout').set('Cookie', phone).expect(204);
    expect((await refresh(phone)).status).toBe(401);
    expect((await refresh(laptop)).status).toBe(200);
  });
});
