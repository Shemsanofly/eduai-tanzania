import { describe, expect, it } from 'vitest';
import { addDays } from '../src/utils/numbers.js';
import { answersFor, as, classroom, createAdmin, createParent, createQuiz, link, prisma, RIGHT } from './helpers.js';

async function family(options = {}) {
  const room = await classroom(options);
  const [parent, stranger] = await Promise.all([createParent(), createParent()]);
  await link(parent.id, room.student.id);
  return { ...room, parent, stranger };
}
const types = async (user: { id: string }) => (await as(user).get('/notifications')).body.notifications.map((n: { type: string }) => n.type);

describe('parent access', () => {
  it('shows a linked parent the report', async () => {
    const { parent, student, course } = await family();
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT));
    const report = await as(parent).get(`/monitoring/students/${student.id}/report`);
    expect(report.status).toBe(200);
    expect(report.body.report).toMatchObject({ student: { fullName: student.fullName }, overall: { average: 100 } });
    expect(report.body.report.courses[0]).toMatchObject({ average: 100, assignmentsDone: 1, assignmentsTotal: 1 });
    const pdf = await as(parent).get(`/monitoring/students/${student.id}/report.pdf`);
    expect(pdf.headers['content-type']).toMatch(/pdf/);
  });

  it('refuses every student route to a parent who is not linked', async () => {
    const { stranger, student, teacher } = await family();
    const client = as(stranger);
    const responses = await Promise.all([
      client.get(`/monitoring/students/${student.id}/report`),
      client.get(`/monitoring/students/${student.id}/report.pdf`),
      client.get(`/monitoring/students/${student.id}/term-reports`),
      client.get(`/monitoring/students/${student.id}/alerts`),
      client.post('/messages', { studentId: student.id, teacherId: teacher.id, body: 'Hello' }),
    ]);
    expect(responses.map((r) => r.status)).toEqual([403, 403, 403, 403, 403]);
    expect((await client.get('/monitoring/students')).body.students).toEqual([]);
  });

  it('ends when the link is removed', async () => {
    const { parent, student } = await family();
    await prisma.parentStudentLink.deleteMany({ where: { parentId: parent.id } });
    expect((await as(parent).get(`/monitoring/students/${student.id}/report`)).status).toBe(403);
  });

  it('limits teachers to students they teach and administrators to their school', async () => {
    const { otherTeacher, teacher, admin, student } = await family();
    const { admin: foreignAdmin } = await classroom();
    const url = `/monitoring/students/${student.id}/report`;
    expect((await as(teacher).get(url)).status).toBe(200);
    expect((await as(admin).get(url)).status).toBe(200);
    expect((await as(otherTeacher).get(url)).status).toBe(403);
    expect((await as(foreignAdmin).get(url)).status).toBe(404);
  });
});

describe('academic alerts', () => {
  async function failing(options = {}) {
    const room = await family(options);
    for (const _ of [1, 2]) {
      const quiz = await createQuiz(room.course.id);
      await as(room.student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, ['0', '1', '3', 'false'])).expect(201);
    }
    return { ...room, alert: (await prisma.alert.findFirst({ where: { studentId: room.student.id, type: 'AT_RISK' } }))! };
  }

  it('waits for the teacher before the parent hears about it', async () => {
    const { parent, teacher, student, alert } = await failing();
    expect(alert.status).toBe('PENDING');
    expect(await types(parent)).toEqual([]);
    expect((await as(parent).get(`/monitoring/students/${student.id}/alerts`)).body.alerts).toEqual([]);
    expect(await types(teacher)).toContain('ALERT_REVIEW');
    await as(teacher).post(`/alerts/${alert.id}/review`, { decision: 'APPROVED', message: 'Asha needs help with algebra.' }).expect(200);
    const [note] = (await as(parent).get('/notifications')).body.notifications;
    expect(note).toMatchObject({ type: 'ACADEMIC_ALERT', bodyEn: 'Asha needs help with algebra.', smsStatus: 'SIMULATED' });
    expect((await as(parent).get(`/monitoring/students/${student.id}/alerts`)).body.alerts).toHaveLength(1);
  });

  it('does not reach the parent when rejected, and only the course teacher decides', async () => {
    const { parent, teacher, otherTeacher, alert } = await failing();
    expect((await as(otherTeacher).post(`/alerts/${alert.id}/review`, { decision: 'APPROVED' })).status).toBe(403);
    await as(teacher).post(`/alerts/${alert.id}/review`, { decision: 'REJECTED', reason: 'He was ill.' }).expect(200);
    expect(await types(parent)).toEqual([]);
    expect((await as(teacher).post(`/alerts/${alert.id}/review`, { decision: 'APPROVED' })).status).toBe(409);
  });

  it('finds missed work when the teacher runs a check', async () => {
    const { teacher, student, course } = await family();
    // Work that was due before the student enrolled does not count as missed.
    await prisma.enrollment.updateMany({ where: { studentId: student.id }, data: { createdAt: addDays(new Date(), -10) } });
    await createQuiz(course.id, { dueDate: addDays(new Date(), -2) });
    const scan = await as(teacher).post('/alerts/scan');
    expect(scan.body.created).toBeGreaterThanOrEqual(1);
    expect(await prisma.alert.count({ where: { studentId: student.id, type: 'MISSED_WORK' } })).toBe(1);
    expect((await as(teacher).post('/alerts/scan')).body.created).toBe(0);
  });

  it('is not produced without premium', async () => {
    const { alert, teacher } = await failing({ premium: false });
    expect(alert).toBeNull();
    expect((await as(teacher).post('/alerts/scan')).status).toBe(402);
  });
});

describe('talking to the teacher', () => {
  it('carries messages both ways and notifies the other side', async () => {
    const { parent, teacher, student } = await family();
    const sent = await as(parent).post('/messages', { studentId: student.id, teacherId: teacher.id, body: 'How can I help at home?' });
    expect(sent.status).toBe(201);
    expect(await types(teacher)).toContain('NEW_MESSAGE');
    const threads = await as(teacher).get('/messages/threads');
    expect(threads.body.threads[0]).toMatchObject({ unread: 1 });
    await as(teacher).post(`/messages/threads/${sent.body.thread.id}`, { body: 'Ten minutes of practice a day.' }).expect(201);
    const thread = await as(parent).get(`/messages/threads/${sent.body.thread.id}`);
    expect(thread.body.thread.messages).toHaveLength(2);
    expect(await types(parent)).toContain('NEW_MESSAGE');
  });

  it('refuses teachers who do not teach the student and people outside the thread', async () => {
    const { parent, teacher, otherTeacher, student, stranger } = await family();
    expect((await as(parent).post('/messages', { studentId: student.id, teacherId: otherTeacher.id, body: 'Hi' })).status).toBe(403);
    const sent = await as(parent).post('/messages', { studentId: student.id, teacherId: teacher.id, body: 'Hi' });
    expect((await as(stranger).get(`/messages/threads/${sent.body.thread.id}`)).status).toBe(404);
  });
});

describe('feedback and published reports', () => {
  it('tells the student and the parent about new feedback', async () => {
    const { parent, teacher, otherTeacher, student, course } = await family();
    const body = { studentId: student.id, courseId: course.id, body: 'Great effort this week.' };
    expect((await as(otherTeacher).post('/feedback', body)).status).toBe(403);
    await as(teacher).post('/feedback', body).expect(201);
    expect(await types(parent)).toContain('TEACHER_FEEDBACK');
    expect(await types(student)).toContain('TEACHER_FEEDBACK');
  });

  it('publishes term reports as fixed snapshots', async () => {
    const { parent, admin, student, course } = await family();
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT));
    const published = await as(admin).post('/reports/term', { term: 'Term 1, 2026' });
    expect(published.body).toMatchObject({ published: 1 });
    expect(await types(parent)).toContain('REPORT_PUBLISHED');
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, []));
    const reports = await as(parent).get(`/monitoring/students/${student.id}/term-reports`);
    expect(reports.body.reports[0].data.overall.average).toBe(100);
    expect((await as(admin).post('/reports/term', { term: 'Term 1, 2026' })).status).toBe(409);
    // The risk level is the engine's opinion, so it must not reach families through the back door.
    expect(reports.body.reports[0].data.courses[0].riskLevel).toBe('NOT_ASSESSED');
    const links = await prisma.notification.findMany({ where: { type: 'REPORT_PUBLISHED', userId: { in: [parent.id, student.id] } } });
    expect(Object.fromEntries(links.map((n) => [n.userId, n.link]))).toEqual({ [parent.id]: `/app/children/${student.id}`, [student.id]: '/app/reports' });
  });

  it('gives administrators a school report', async () => {
    const { admin, teacher } = await family();
    const report = await as(admin).get('/reports/school');
    expect(report.body.report).toMatchObject({ totals: { students: 1, teachers: 2, activeCourses: 1 } });
    expect((await as(admin).get('/reports/school.csv')).headers['content-type']).toMatch(/csv/);
    expect((await as(admin).get('/reports/school.pdf')).headers['content-type']).toMatch(/pdf/);
    expect((await as(teacher).get('/reports/school')).status).toBe(403);
  });

  it('publishes a term once, even when two administrators press the button together', async () => {
    const { admin, school } = await family();
    const second = await createAdmin(school.id);
    const answers = await Promise.all([admin, second].map((who) => as(who).post('/reports/term', { term: 'Term 2, 2026' })));
    expect(answers.map((a) => a.status).sort()).toEqual([201, 409]);
    expect(answers.find((a) => a.status === 409)!.body.error.code).toBe('TERM_PUBLISHED');
  });
});

describe('notifications', () => {
  it('can be read one by one or together, only by their owner', async () => {
    const { teacher, student, course } = await family();
    await as(teacher).post('/feedback', { studentId: student.id, courseId: course.id, body: 'One' });
    await as(teacher).post('/feedback', { studentId: student.id, courseId: course.id, body: 'Two' });
    const inbox = await as(student).get('/notifications');
    expect(inbox.body.unread).toBe(2);
    expect((await as(teacher).post(`/notifications/${inbox.body.notifications[0].id}/read`)).status).toBe(404);
    await as(student).post(`/notifications/${inbox.body.notifications[0].id}/read`).expect(204);
    expect((await as(student).get('/notifications')).body.unread).toBe(1);
    await as(student).post('/notifications/read-all').expect(204);
    expect((await as(student).get('/notifications')).body.unread).toBe(0);
  });
});
