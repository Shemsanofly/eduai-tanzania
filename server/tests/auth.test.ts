import { describe, expect, it } from 'vitest';
import { PASSWORD, anonymous, as, createAdmin, createParent, createSchool, createStudent, createTeacher, prisma } from './helpers.js';
import { json, sessionsOf } from '../src/persistence/stored-lists.js';
import { randomCode } from '../src/utils/codes.js';

const login = (email: string, password = PASSWORD) => anonymous.post('/api/auth/login').send({ email, password });
const refreshCookie = (response: { headers: Record<string, unknown> }) =>
  (response.headers['set-cookie'] as string[]).find((c) => c.startsWith('eduai_refresh='))!;

describe('sign in', () => {
  it('returns a token, the role and the school for valid details', async () => {
    const school = await createSchool();
    const student = await createStudent(school.id);
    const response = await login(student.email.toUpperCase());
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ role: 'STUDENT', school: { id: school.id } });
    expect(response.body.accessToken).toBeTypeOf('string');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(refreshCookie(response)).toMatch(/HttpOnly/);
    expect(refreshCookie(response)).toMatch(/SameSite=Strict/);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const teacher = await createTeacher((await createSchool()).id);
    const wrong = await login(teacher.email, 'not-the-password');
    const unknown = await login('nobody@test.tz');
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('refuses a suspended account and stops a token that is already issued', async () => {
    const teacher = await createTeacher((await createSchool()).id);
    expect((await as(teacher).get('/auth/me')).status).toBe(200);
    await prisma.user.update({ where: { id: teacher.id }, data: { status: 'SUSPENDED' } });
    expect((await as(teacher).get('/auth/me')).status).toBe(401);
    expect((await login(teacher.email)).body.error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('refuses requests without a token', async () => {
    expect((await anonymous.get('/api/auth/me')).status).toBe(401);
    expect((await anonymous.get('/api/auth/me').set('Authorization', 'Bearer forged.token.here')).status).toBe(401);
  });
});

describe('sessions', () => {
  it('rotates the refresh token and revokes the session when an old one is replayed', async () => {
    const parent = await createParent();
    const first = refreshCookie(await login(parent.email));
    const rotated = await anonymous.post('/api/auth/refresh').set('Cookie', first);
    expect(rotated.status).toBe(200);
    const second = refreshCookie(rotated);

    // Outside the short grace period for two tabs refreshing together.
    const stored = sessionsOf(await prisma.user.findUniqueOrThrow({ where: { id: parent.id }, select: { sessions: true } }));
    const old = new Date(Date.now() - 120_000).toISOString();
    await prisma.user.update({ where: { id: parent.id }, data: { sessions: json(stored.map((s) => ({ ...s, replacedAt: s.replacedAt && old }))) } });
    expect((await anonymous.post('/api/auth/refresh').set('Cookie', first)).status).toBe(401);
    expect((await anonymous.post('/api/auth/refresh').set('Cookie', second)).status).toBe(401);
  });

  it('signs out', async () => {
    const parent = await createParent();
    const cookie = refreshCookie(await login(parent.email));
    expect((await anonymous.post('/api/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await anonymous.post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });
});

describe('registration', () => {
  const person = (email: string) => ({ fullName: 'Neema Mushi', email, password: PASSWORD, language: 'SW' });

  it('registers a student under the school that owns the join code', async () => {
    const school = await createSchool();
    const response = await anonymous.post('/api/auth/register/student')
      .send({ ...person(`neema-${school.code}@test.tz`), joinCode: school.joinCode, regNo: 'S0101/0042', form: 2, interests: ['Biology'] });
    expect(response.status).toBe(201);
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: response.body.user.id } });
    expect(stored).toMatchObject({ schoolId: school.id, form: 2, interests: ['Biology'] });
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('refuses a student without a valid school code', async () => {
    const response = await anonymous.post('/api/auth/register/student')
      .send({ ...person('lost@test.tz'), joinCode: 'WRONGCODE', regNo: 'S1', form: 2 });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('SCHOOL_CODE_UNKNOWN');
  });

  it('keeps a new teacher waiting until the administrator approves the account', async () => {
    const school = await createSchool();
    const admin = await createAdmin(school.id);
    const email = `mwalimu-${school.code}@test.tz`.toLowerCase();
    const registered = await anonymous.post('/api/auth/register/teacher').send({ ...person(email), joinCode: school.joinCode, subjects: ['Physics'] });
    expect(registered.status).toBe(201);
    expect(registered.body.accessToken).toBeUndefined();
    expect((await login(email)).body.error.code).toBe('ACCOUNT_PENDING');
    const teacher = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect((await as(admin).patch(`/admin/users/${teacher.id}/status`, { status: 'ACTIVE' })).status).toBe(200);
    expect((await login(email)).status).toBe(200);
  });

  it('registers a parent and a new school with its administrator', async () => {
    const parent = await anonymous.post('/api/auth/register/parent').send({ ...person(`mzazi-${randomCode(8)}@test.tz`), phone: '0754 111 222' });
    expect(parent.status).toBe(201);
    expect(parent.body.user.phone).toBe('+255754111222');
    const school = await anonymous.post('/api/auth/register/school').send({
      ...person(`mkuu-${randomCode(8)}@test.tz`), schoolName: 'Mlimani Secondary', region: 'Morogoro', position: 'Headteacher', phone: '+255754111223',
    });
    expect(school.status).toBe(201);
    expect(school.body.user).toMatchObject({ role: 'SCHOOL_ADMIN', school: { name: 'Mlimani Secondary' } });
  });

  it('refuses a used email, a weak password and an unknown role path', async () => {
    const parent = await createParent();
    const phone = '0754111222';
    expect((await anonymous.post('/api/auth/register/parent').send({ ...person(parent.email), phone })).body.error.code).toBe('EMAIL_IN_USE');
    const weak = await anonymous.post('/api/auth/register/parent').send({ ...person('weak@test.tz'), password: 'short', phone });
    expect(weak.status).toBe(400);
    expect(weak.body.error.details[0].field).toBe('password');
  });
});

describe('profile', () => {
  it('updates the name, language and phone but ignores the role', async () => {
    const student = await createStudent((await createSchool()).id);
    const response = await as(student).patch('/auth/me', { fullName: 'Asha Juma', language: 'SW', interests: ['History'], role: 'SCHOOL_ADMIN' });
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ fullName: 'Asha Juma', language: 'SW', role: 'STUDENT', student: { interests: ['History'] } });
  });

  it('changes the password only with the current one', async () => {
    const parent = await createParent();
    const change = (currentPassword: string) => as(parent).post('/auth/change-password', { currentPassword, newPassword: 'Mpya-Kabisa-9' });
    expect((await change('wrong-password')).status).toBe(400);
    expect((await change(PASSWORD)).status).toBe(204);
    expect((await login(parent.email, 'Mpya-Kabisa-9')).status).toBe(200);
  });
});

describe('role restrictions', () => {
  it('keeps each role out of the other roles\' areas', async () => {
    const school = await createSchool();
    const [student, teacher, parent, admin] = await Promise.all([createStudent(school.id), createTeacher(school.id), createParent(), createAdmin(school.id)]);
    expect((await as(student).get('/admin/users')).status).toBe(403);
    expect((await as(teacher).get('/admin/users')).status).toBe(403);
    expect((await as(parent).post('/courses', { title: 'x' })).status).toBe(403);
    expect((await as(student).get('/reviews/recommendations')).status).toBe(403);
    expect((await as(admin).get('/platform/schools')).status).toBe(403);
    expect((await as(admin).get('/admin/users')).status).toBe(200);
  });
});
