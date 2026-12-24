import { describe, expect, it } from 'vitest';
import { anonymous, as, classroom, createStudent, link, createParent } from './helpers.js';
import { signAccessToken } from '../src/utils/tokens.js';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
const upload = (userId: string, courseId: string, file: Buffer, name: string, type = 'DOCUMENT') =>
  anonymous.post(`/api/courses/${courseId}/materials`).set('Authorization', `Bearer ${signAccessToken(userId)}`)
    .field('type', type).field('title', 'Notes').field('topic', 'Algebra').attach('file', file, name);

describe('learning materials', () => {
  it('stores a PDF and serves it only to people who may see the course', async () => {
    const { teacher, otherTeacher, student, school, course } = await classroom();
    const saved = await upload(teacher.id, course.id, PDF, 'algebra notes.pdf');
    expect(saved.status).toBe(201);
    expect(saved.body.material).toMatchObject({ type: 'DOCUMENT', fileName: 'algebra notes.pdf', mimeType: 'application/pdf' });
    expect(saved.body.material.fileUrl).toBeUndefined();
    const url = `/materials/${saved.body.material.id}/file`;
    const download = await as(student).get(url);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toMatch(/application\/pdf/);
    expect(download.headers['x-content-type-options']).toBe('nosniff');
    const notEnrolled = await createStudent(school.id);
    const parent = await createParent();
    await link(parent.id, student.id);
    expect((await as(notEnrolled).get(url)).status).toBe(403);
    expect((await as(otherTeacher).get(url)).status).toBe(403);
    expect((await as(parent).get(url)).status).toBe(403);
    expect((await anonymous.get(`/api${url}`)).status).toBe(401);
  });

  it('refuses a disallowed type and a file whose content does not match its name', async () => {
    const { teacher, course } = await classroom();
    expect((await upload(teacher.id, course.id, Buffer.from('MZ...'), 'virus.exe')).body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect((await upload(teacher.id, course.id, Buffer.from('<script>alert(1)</script>'), 'notes.pdf')).body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect((await upload(teacher.id, course.id, PDF, 'clip.pdf', 'VIDEO')).body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
  });

  it('accepts notes and web links, and refuses unsafe links', async () => {
    const { teacher, course } = await classroom();
    const add = (body: object) => as(teacher).post(`/courses/${course.id}/materials`, { title: 'T', topic: 'Algebra', ...body });
    expect((await add({ type: 'NOTE', body: 'Collect like terms.' })).status).toBe(201);
    expect((await add({ type: 'NOTE' })).status).toBe(400);
    expect((await add({ type: 'LINK', url: 'https://www.tie.go.tz/' })).status).toBe(201);
    expect((await add({ type: 'LINK', url: 'javascript:alert(1)' })).status).toBe(400);
  });
});
