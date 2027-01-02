import type { Assignment, Language, Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { json, newQuestions, questionsOf } from '../../persistence/stored-lists.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';
import type { AssignmentChanges, AssignmentInput } from '../../validators/course.validators.js';
import { generateQuiz } from '../aiengine/generation.service.js';
import { sendPush } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';
import { readCourse, teachCourse } from './course.service.js';

/** Questions hold the right answers, so a query has to ask for them. */
const withQuestions = { questions: false } satisfies Prisma.AssignmentOmit;
const present = <T extends Pick<Assignment, 'questions'>>(assignment: T) => ({ ...assignment, questions: questionsOf(assignment) });

export async function createAssignment(user: AuthUser, courseId: string, input: AssignmentInput) {
  await teachCourse(user, courseId);
  const { questions, ...values } = input;
  return present(await prisma.assignment.create({
    // A teacher's own work needs no separate approval. AI drafts do.
    data: { ...values, courseId, source: 'MANUAL', approvedAt: new Date(), questions: json(newQuestions(questions)) },
    omit: withQuestions,
  }));
}

/** Sequence messages 24 and 25: requestQuizDraft(topic, language), generateQuiz(). */
export async function requestQuizDraft(user: AuthUser, courseId: string, request: { topic: string; language: Language; count: number }) {
  const course = await teachCourse(user, courseId);
  const { questions, provider } = await generateQuiz({ ...request, subject: course.subject, form: course.form });
  return present(await prisma.assignment.create({
    data: {
      courseId, type: 'QUIZ', title: request.topic, topic: request.topic, source: 'AI', aiProvider: provider, approvedAt: null,
      questions: json(newQuestions(questions.map((question) => ({ ...question, topic: request.topic })))),
    },
    omit: withQuestions,
  }));
}

async function ownAssignment(user: AuthUser, id: string) {
  const assignment = await prisma.assignment.findUnique({ where: { id }, omit: withQuestions, include: { _count: { select: { attempts: true } } } });
  if (!assignment) throw notFound('The assignment');
  await teachCourse(user, assignment.courseId);
  return { ...assignment, hasQuestions: questionsOf(assignment).length > 0 };
}

/** Students get the questions without the answers. Unpublished work does not exist for them. */
export async function getAssignment(user: AuthUser, id: string) {
  const found = await prisma.assignment.findUnique({ where: { id }, omit: withQuestions, include: { course: { select: { id: true, title: true } } } });
  const assignment = found && present(found);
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
  return present(await prisma.assignment.update({ where: { id }, data: { ...values, ...(questions && { questions: json(newQuestions(questions)) }) }, omit: withQuestions }));
}

export async function deleteAssignment(user: AuthUser, id: string): Promise<void> {
  const assignment = await ownAssignment(user, id);
  if (assignment._count.attempts) throw conflict('HAS_ATTEMPTS', 'Students have already submitted, so this cannot be deleted.');
  await prisma.assignment.delete({ where: { id } });
}

/** Sequence message 26: editAndApprove(quiz). */
export async function approveAssignment(user: AuthUser, id: string) {
  const assignment = await ownAssignment(user, id);
  if (!assignment.hasQuestions) throw badRequest('NO_QUESTIONS', 'Add at least one question first.');
  const approved = await prisma.assignment.update({ where: { id }, data: { approvedAt: assignment.approvedAt ?? new Date() }, omit: withQuestions });
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'AI_CONTENT_APPROVED', entityType: 'Assignment', entityId: id });
  return present(approved);
}

/** Sequence messages 27 to 29: publishAssignment(dueDate), notifyEnrolled, newAssignmentAlert. */
export async function publishAssignment(user: AuthUser, id: string, dueDate: Date) {
  const assignment = await ownAssignment(user, id);
  if (!assignment.hasQuestions) throw badRequest('NO_QUESTIONS', 'Add at least one question first.');
  if (!assignment.approvedAt) throw conflict('NOT_APPROVED', 'Review and approve this AI draft before you publish it.');
  const published = await prisma.assignment.update({
    where: { id }, data: { published: true, dueDate, publishedAt: assignment.publishedAt ?? new Date() }, omit: withQuestions, include: { course: { select: { title: true } } },
  });
  if (!assignment.published) {
    await notifyEnrolled(published.courseId, id, templates.newAssignment(published.title, published.course.title, dueDate));
    await audit({ schoolId: user.schoolId, actorId: user.id, action: 'ASSIGNMENT_PUBLISHED', entityType: 'Assignment', entityId: id, detail: { title: published.title } });
  } else if (assignment.dueDate?.getTime() !== dueDate.getTime()) {
    await notifyEnrolled(published.courseId, id, templates.dueDateChanged(published.title, published.course.title, dueDate));
  }
  return present(published);
}

async function notifyEnrolled(courseId: string, assignmentId: string, content: ReturnType<typeof templates.newAssignment>): Promise<void> {
  const enrolled = await prisma.enrollment.findMany({ where: { courseId }, select: { studentId: true } });
  await sendPush({ userIds: enrolled.map((e) => e.studentId), type: 'NEW_ASSIGNMENT', link: `/app/assignments/${assignmentId}`, content });
}

export async function listSubmissions(user: AuthUser, id: string) {
  await ownAssignment(user, id);
  return prisma.quizAttempt.findMany({
    where: { assignmentId: id }, orderBy: [{ status: 'asc' }, { submittedAt: 'desc' }, { student: { fullName: 'asc' } }],
    include: { student: { select: { id: true, fullName: true, regNo: true } } },
  });
}
