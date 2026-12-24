import { describe, expect, it } from 'vitest';
import { PASSWORD, anonymous, as, classroom, createAdmin, createParent, createSchool, createStudent, prisma } from './helpers.js';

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
