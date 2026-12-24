import bcrypt from 'bcrypt';
import request, { type Test } from 'supertest';
import { createApp } from '../src/app.js';
import type { Language } from '../src/generated/prisma/client.js';
import { prisma } from '../src/persistence/prisma.js';
import { randomCode } from '../src/utils/codes.js';
import { signAccessToken } from '../src/utils/tokens.js';
import { addDays } from '../src/utils/numbers.js';

export { prisma };
export const app = createApp();
export const PASSWORD = 'Elimu-2026!';
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

/** A signed-in HTTP client. */
export function as(user: { id: string }) {
  const token = signAccessToken(user.id);
  const send = (method: 'get' | 'post' | 'patch' | 'delete') => (url: string, body?: object): Test => {
    const call = request(app)[method](`/api${url}`).set('Authorization', `Bearer ${token}`);
    return body ? call.send(body) : call;
  };
  return { get: send('get'), post: send('post'), patch: send('patch'), del: send('delete') };
}
export const anonymous = request(app);

const unique = () => randomCode(8).toLowerCase();
const account = (role: string, schoolId: string | null, language: Language = 'EN') => ({
  fullName: `Test ${role} ${unique()}`, email: `${role.toLowerCase()}-${unique()}@test.tz`, passwordHash, language, schoolId, phone: '+255712345678',
});

export const createSchool = () =>
  prisma.school.create({ data: { name: `School ${unique()}`, region: 'Dodoma', code: randomCode(8), joinCode: randomCode(8) } });

export const createTeacher = (schoolId: string) =>
  prisma.user.create({ data: { ...account('TEACHER', schoolId), role: 'TEACHER', teacher: { create: { subjects: ['Mathematics'] } } } });

export const createStudent = (schoolId: string, form = 2, language: Language = 'EN') =>
  prisma.user.create({
    data: {
      ...account('STUDENT', schoolId, language), role: 'STUDENT',
      student: { create: { schoolId, form, regNo: `S.${randomCode(8)}`, linkCode: randomCode(8) } },
    },
    include: { student: true },
  });

export const createParent = () =>
  prisma.user.create({ data: { ...account('PARENT', null), role: 'PARENT', parent: { create: {} } } });

export const createAdmin = (schoolId: string, platformOperator = false) =>
  prisma.user.create({
    data: { ...account('SCHOOL_ADMIN', schoolId), role: 'SCHOOL_ADMIN', schoolAdmin: { create: { position: 'Headteacher', platformOperator } } },
  });

export const createCourse = (schoolId: string, teacherId: string, extra: object = {}) =>
  prisma.course.create({ data: { schoolId, teacherId, title: `Mathematics ${unique()}`, subject: 'Mathematics', form: 2, topics: ['Algebra', 'Geometry'], ...extra } });

export const enrol = (studentId: string, courseId: string) => prisma.enrollment.create({ data: { studentId, courseId } });
export const link = (parentId: string, studentId: string) => prisma.parentStudentLink.create({ data: { parentId, studentId } });

export async function activatePremium(schoolId: string, expiry = addDays(new Date(), 30)) {
  const plan = await createPlan();
  return prisma.subscription.create({ data: { schoolId, planId: plan.id, status: 'ACTIVE', startsAt: new Date(), expiry } });
}

export const createPlan = (priceTzs = 150_000, durationDays = 30) =>
  prisma.subscriptionPlan.create({
    data: { code: `PLAN-${unique()}`, nameEn: 'Monthly', nameSw: 'Kila mwezi', descriptionEn: 'x', descriptionSw: 'x', priceTzs, durationDays },
  });

/** A published quiz: two algebra questions (index 1 and 0 are right) and two geometry questions (25 and true). */
export async function createQuiz(courseId: string, extra: object = {}) {
  return prisma.assignment.create({
    data: {
      courseId, type: 'QUIZ', title: `Quiz ${unique()}`, topic: 'Algebra', maxAttempts: 2, approvedAt: new Date(), published: true,
      publishedAt: new Date(), dueDate: addDays(new Date(), 7),
      questions: {
        create: [
          { position: 1, type: 'MULTIPLE_CHOICE', text: 'Solve 2x = 6', options: ['2', '3', '6'], answerKey: '1', topic: 'Algebra' },
          { position: 2, type: 'MULTIPLE_CHOICE', text: 'Solve x + 1 = 5', options: ['4', '5', '6'], answerKey: '0', topic: 'Algebra' },
          { position: 3, type: 'NUMERIC', text: '5 squared', answerKey: '25', topic: 'Geometry' },
          { position: 4, type: 'TRUE_FALSE', text: 'A square has four equal sides', answerKey: 'true', topic: 'Geometry' },
        ],
      },
      ...extra,
    },
    include: { questions: { orderBy: { position: 'asc' } } },
  });
}

export const RIGHT = ['1', '0', '25', 'true'];
export const answersFor = (quiz: { questions: { id: string }[] }, responses: string[]) => ({
  answers: quiz.questions.map((question, index) => ({ questionId: question.id, response: responses[index] ?? '' })),
});

/** A school with a teacher, a course and an enrolled student. */
export async function classroom({ premium = true } = {}) {
  const school = await createSchool();
  const [teacher, otherTeacher, student, admin] = await Promise.all([
    createTeacher(school.id), createTeacher(school.id), createStudent(school.id), createAdmin(school.id),
  ]);
  const course = await createCourse(school.id, teacher.id);
  await enrol(student.id, course.id);
  if (premium) await activatePremium(school.id);
  return { school, teacher, otherTeacher, student, admin, course };
}
