import type { Language, Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';
import type { AssignmentChanges, AssignmentInput } from '../../validators/course.validators.js';
import { generateQuiz } from '../aiengine/generation.service.js';
import { sendPush } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';
import { readCourse, teachCourse } from './course.service.js';

const withQuestions = { questions: { orderBy: { position: 'asc' } } } satisfies Prisma.AssignmentInclude;
const numberedQuestions = (questions: AssignmentInput['questions']) => questions.map((question, index) => ({ ...question, position: index + 1 }));

export async function createAssignment(user: AuthUser, courseId: string, input: AssignmentInput) {
  await teachCourse(user, courseId);
  const { questions, ...values } = input;
  return prisma.assignment.create({
    // A teacher's own work needs no separate approval. AI drafts do.
    data: { ...values, courseId, source: 'MANUAL', approvedAt: new Date(), questions: { create: numberedQuestions(questions) } },
    include: withQuestions,
  });
}

/** Sequence messages 24 and 25: requestQuizDraft(topic, language), generateQuiz(). */
export async function requestQuizDraft(user: AuthUser, courseId: string, request: { topic: string; language: Language; count: number }) {
  const course = await teachCourse(user, courseId);
  const { questions, provider } = await generateQuiz({ ...request, subject: course.subject, form: course.form });
  return prisma.assignment.create({
    data: {
      courseId, type: 'QUIZ', title: request.topic, topic: request.topic, source: 'AI', aiProvider: provider, approvedAt: null,
      questions: { create: questions.map((question, index) => ({ ...question, topic: request.topic, position: index + 1, marks: 1 })) },
    },
    include: withQuestions,
  });
}

async function ownAssignment(user: AuthUser, id: string) {
  const assignment = await prisma.assignment.findUnique({ where: { id }, include: { _count: { select: { attempts: true, questions: true } } } });
  if (!assignment) throw notFound('The assignment');
  await teachCourse(user, assignment.courseId);
  return assignment;
}

/** Students get the questions without the answers. Unpublished work does not exist for them. */
export async function getAssignment(user: AuthUser, id: string) {
  const assignment = await prisma.assignment.findUnique({ where: { id }, include: { ...withQuestions, course: { select: { id: true, title: true } } } });
  if (!assignment || (user.role === 'STUDENT' && !assignment.published)) throw notFound('The assignment');
  await readCourse(user, assignment.courseId);
  if (user.role !== 'STUDENT') return assignment;
  const attempts = await prisma.quizAttempt.findMany({
    where: { assignmentId: id, studentId: user.id }, orderBy: { attemptNumber: 'desc' }, select: { id: true, attemptNumber: true, status: true, score: true, submittedAt: true },
  });
  return {
    ...assignment, attempts,
    questions: assignment.questions.map(({ id: questionId, position, type, text, options, marks, topic }) => ({ id: questionId, position, type, text, options, marks, topic })),
  };
}

/** Editing an approved AI draft is part of approving it. After the first submission the questions are fixed. */
export async function updateAssignment(user: AuthUser, id: string, changes: AssignmentChanges) {
  const assignment = await ownAssignment(user, id);
  const { questions, ...values } = changes;
  if (questions && assignment._count.attempts) throw conflict('HAS_ATTEMPTS', 'Students have already submitted, so the questions cannot change.');
  return prisma.$transaction(async (tx) => {
    if (questions) {
      await tx.question.deleteMany({ where: { assignmentId: id } });
      await tx.question.createMany({ data: numberedQuestions(questions).map((question) => ({ ...question, assignmentId: id })) });
    }
    return tx.assignment.update({ where: { id }, data: values, include: withQuestions });
  });
}

export async function deleteAssignment(user: AuthUser, id: string): Promise<void> {
  const assignment = await ownAssignment(user, id);
  if (assignment._count.attempts) throw conflict('HAS_ATTEMPTS', 'Students have already submitted, so this cannot be deleted.');
  await prisma.assignment.delete({ where: { id } });
}

/** Sequence message 26: editAndApprove(quiz). */
export async function approveAssignment(user: AuthUser, id: string) {
  const assignment = await ownAssignment(user, id);
  if (!assignment._count.questions) throw badRequest('NO_QUESTIONS', 'Add at least one question first.');
  const approved = await prisma.assignment.update({ where: { id }, data: { approvedAt: assignment.approvedAt ?? new Date() }, include: withQuestions });
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'AI_CONTENT_APPROVED', entityType: 'Assignment', entityId: id });
  return approved;
}

/** Sequence messages 27 to 29: publishAssignment(dueDate), notifyEnrolled, newAssignmentAlert. */
export async function publishAssignment(user: AuthUser, id: string, dueDate: Date) {
  const assignment = await ownAssignment(user, id);
  if (!assignment._count.questions) throw badRequest('NO_QUESTIONS', 'Add at least one question first.');
  if (!assignment.approvedAt) throw conflict('NOT_APPROVED', 'Review and approve this AI draft before you publish it.');
  const published = await prisma.assignment.update({
    where: { id }, data: { published: true, dueDate, publishedAt: assignment.publishedAt ?? new Date() }, include: { ...withQuestions, course: { select: { title: true } } },
  });
  if (!assignment.published) {
    await notifyEnrolled(published.courseId, id, templates.newAssignment(published.title, published.course.title, dueDate));
    await audit({ schoolId: user.schoolId, actorId: user.id, action: 'ASSIGNMENT_PUBLISHED', entityType: 'Assignment', entityId: id, detail: { title: published.title } });
  } else if (assignment.dueDate?.getTime() !== dueDate.getTime()) {
    await notifyEnrolled(published.courseId, id, templates.dueDateChanged(published.title, published.course.title, dueDate));
  }
  return published;
}

async function notifyEnrolled(courseId: string, assignmentId: string, content: ReturnType<typeof templates.newAssignment>): Promise<void> {
  const enrolled = await prisma.enrollment.findMany({ where: { courseId }, select: { studentId: true } });
  await sendPush({ userIds: enrolled.map((e) => e.studentId), type: 'NEW_ASSIGNMENT', link: `/app/assignments/${assignmentId}`, content });
}

export async function listSubmissions(user: AuthUser, id: string) {
  await ownAssignment(user, id);
  const attempts = await prisma.quizAttempt.findMany({
    where: { assignmentId: id }, orderBy: [{ status: 'asc' }, { submittedAt: 'desc' }],
    include: { student: { select: { regNo: true, user: { select: { fullName: true } } } } },
  });
  return attempts.map(({ student, ...attempt }) => ({ ...attempt, student: { id: attempt.studentId, fullName: student.user.fullName, regNo: student.regNo } }));
}
