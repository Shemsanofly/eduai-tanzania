import { describe, expect, it } from 'vitest';
import { PASSWORD, anonymous, answersFor, as, classroom, createAdmin, createParent, createQuiz, createSchool, createStudent, link, prisma, RIGHT } from './helpers.js';

describe('user management', () => {
  it('creates a user with a temporary password that works', async () => {
    const { admin, school } = await classroom();
    const email = `new-${school.code}@test.tz`.toLowerCase();
    const created = await as(admin).post('/admin/users', { role: 'STUDENT', fullName: 'Juma Ally', email, language: 'SW', regNo: 'S0900/1', form: 3 });
    expect(created.status).toBe(201);
    const login = await anonymous.post('/api/auth/login').send({ email, password: created.body.temporaryPassword });
    expect(login.body.user).toMatchObject({ role: 'STUDENT', school: { id: school.id } });
  });

  it('never shows or changes users of another school', async () => {
    const { admin } = await classroom();
    const elsewhere = await createStudent((await createSchool()).id);
    const list = await as(admin).get('/admin/users');
    expect(list.body.users.map((u: { id: string }) => u.id)).not.toContain(elsewhere.id);
    expect((await as(admin).patch(`/admin/users/${elsewhere.id}/status`, { status: 'SUSPENDED' })).status).toBe(404);
    expect((await as(admin).post(`/admin/users/${elsewhere.id}/reset-password`)).status).toBe(404);
  });

  it('will not let administrators lock themselves out', async () => {
    const { admin } = await classroom();
    expect((await as(admin).patch(`/admin/users/${admin.id}/status`, { status: 'SUSPENDED' })).body.error.code).toBe('OWN_ACCOUNT');
  });

  it('promotes a teacher only after their courses are reassigned, and logs it', async () => {
    const { admin, teacher, otherTeacher, course } = await classroom();
    const promote = () => as(admin).patch(`/admin/users/${teacher.id}/role`, { role: 'SCHOOL_ADMIN' });
    expect((await promote()).body.error.code).toBe('TEACHER_HAS_COURSES');
    await as(admin).patch(`/courses/${course.id}/teacher`, { teacherId: otherTeacher.id }).expect(200);
    expect((await promote()).status).toBe(200);
    expect((await as(teacher).get('/admin/users')).status).toBe(200);
    const log = await as(admin).get('/admin/audit');
    expect(log.body.entries.map((e: { action: string }) => e.action)).toContain('USER_ROLE_CHANGED');
  });

  it('corrects a student\'s name, form and registration number', async () => {
    const { admin, school, student, teacher } = await classroom();
    const other = await createStudent(school.id);
    const change = (body: object) => as(admin).patch(`/admin/users/${student.id}`, body);
    await change({ fullName: 'Asha J. Mushi', form: 3, regNo: 's77/1' }).expect(200);
    expect(await prisma.student.findUniqueOrThrow({ where: { userId: student.id }, include: { user: true } })).toMatchObject({ form: 3, regNo: 'S77/1', user: { fullName: 'Asha J. Mushi' } });
    expect((await change({ regNo: other.student!.regNo })).body.error.code).toBe('REG_NO_IN_USE');
    expect((await as(admin).patch(`/admin/users/${teacher.id}`, { form: 3 })).status).toBe(400);
    await change({ email: `new-${student.id}@school.example` }).expect(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: student.id } })).email).toBe(`new-${student.id}@school.example`);
    expect((await change({ email: teacher.email })).body.error.code).toBe('EMAIL_IN_USE');
    const elsewhere = await classroom();
    expect((await as(elsewhere.admin).patch(`/admin/users/${student.id}`, { fullName: 'No' })).status).toBe(404);
  });

  it('resets the password of a parent only when every child is in this school', async () => {
    const { admin, student } = await classroom();
    const elsewhere = await classroom();
    const parent = await createParent();
    const reset = () => as(admin).post(`/admin/users/${parent.id}/reset-password`);
    expect((await reset()).status).toBe(404);
    await link(parent.id, student.id);
    const done = await reset();
    expect((await anonymous.post('/api/auth/login').send({ email: parent.email, password: done.body.temporaryPassword })).status).toBe(200);
    expect((await as(admin).patch(`/admin/users/${parent.id}/status`, { status: 'SUSPENDED' })).status).toBe(404);
    await link(parent.id, elsewhere.student.id);
    expect((await reset()).body.error.code).toBe('PARENT_SHARED');
  });

  it('takes the operator rights away with the administrator role, and protects operators from others', async () => {
    const school = await createSchool();
    const [operator, second, plain] = await Promise.all([createAdmin(school.id, true), createAdmin(school.id, true), createAdmin(school.id)]);
    for (const call of [as(plain).post(`/admin/users/${operator.id}/reset-password`), as(plain).patch(`/admin/users/${operator.id}/status`, { status: 'SUSPENDED' })]) {
      expect((await call).body.error.code).toBe('OPERATOR_ACCOUNT');
    }
    await as(second).patch(`/admin/users/${operator.id}/role`, { role: 'TEACHER' }).expect(200);
    expect((await as(operator).get('/platform/schools')).status).toBe(403);
    await as(plain).patch(`/admin/users/${operator.id}/role`, { role: 'SCHOOL_ADMIN' }).expect(200);
    expect((await as(operator).get('/platform/schools')).status).toBe(403);
  });

  it('lets EduAI staff reset an administrator or parent, never a student or teacher', async () => {
    const operator = await createAdmin((await createSchool()).id, true);
    const { admin, student } = await classroom();
    const reset = (email: string, who = operator) => as(who).post('/platform/reset-password', { email });
    const done = await reset(admin.email);
    expect((await anonymous.post('/api/auth/login').send({ email: admin.email, password: done.body.temporaryPassword })).status).toBe(200);
    expect((await reset(student.email)).status).toBe(404);
    expect((await reset(student.email, admin)).status).toBe(403);
  });

  it('counts everyone who was active on a day in Tanzania, not only sign-ins', async () => {
    const { admin, student, course } = await classroom();
    const quiz = await createQuiz(course.id);
    await as(student).post(`/assignments/${quiz.id}/attempts`, answersFor(quiz, RIGHT)).expect(201);
    // 23:30 UTC is already half past two the next morning in Dodoma.
    const night = new Date(); night.setUTCDate(night.getUTCDate() - 3); night.setUTCHours(23, 30, 0, 0);
    await prisma.quizAttempt.updateMany({ where: { studentId: student.id }, data: { submittedAt: night } });
    const usage = (await as(admin).get('/admin/usage')).body as { day: string; activeUsers: number; submissions: number }[];
    const next = new Date(night.getTime() + 3_600_000 * 3).toISOString().slice(0, 10);
    expect(usage.find((d) => d.day === next)).toMatchObject({ submissions: 1, activeUsers: 1 });
  });
});

describe('parent and student links', () => {
  it('links with the registration number and the private code', async () => {
    const { student, school } = await classroom();
    const parent = await createParent();
    const attempt = (linkCode: string) =>
      as(parent).post('/parent/links', { schoolCode: school.code, regNo: student.student!.regNo, linkCode, relationship: 'Mother' });
    expect((await attempt('WRONGONE')).body.error.code).toBe('LINK_DETAILS_WRONG');
    expect((await attempt(student.student!.linkCode)).status).toBe(201);
    expect((await as(parent).get('/parent/links')).body.students).toHaveLength(1);
    expect((await attempt(student.student!.linkCode)).body.error.code).toBe('ALREADY_LINKED');
  });

  it('lets the administrator remove a link and issue a new code', async () => {
    const { student, admin } = await classroom();
    const parent = await createParent();
    const link = await prisma.parentStudentLink.create({ data: { parentId: parent.id, studentId: student.id } });
    expect((await as(admin).del(`/admin/links/${link.id}`)).status).toBe(204);
    const before = student.student!.linkCode;
    const after = await as(admin).post(`/admin/students/${student.id}/link-code`);
    expect(after.body.linkCode).not.toBe(before);
  });
});

describe('schools on the platform', () => {
  it('lets EduAI staff list and suspend schools without exposing student records', async () => {
    const operator = await createAdmin((await createSchool()).id, true);
    const { school, teacher } = await classroom();
    const list = await as(operator).get(`/platform/schools?search=${school.code}`);
    expect(list.body.schools[0]).toMatchObject({ id: school.id, students: 1, premium: true });
    expect(JSON.stringify(list.body)).not.toContain('regNo');
    await as(operator).patch(`/platform/schools/${school.id}/status`, { status: 'SUSPENDED' }).expect(200);
    expect((await as(teacher).get('/auth/me')).status).toBe(401);
    expect((await anonymous.post('/api/auth/login').send({ email: teacher.email, password: PASSWORD })).body.error.code).toBe('SCHOOL_SUSPENDED');
  });
});
