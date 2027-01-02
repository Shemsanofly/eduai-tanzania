import type { Prisma } from '../../generated/prisma/client.js';
import { checkAssignment, isEnrolled, isPremiumActive } from '../../persistence/access.repository.js';
import { updatePerformanceRecord } from '../../persistence/performance.repository.js';
import { prisma } from '../../persistence/prisma.js';
import { answersOf, json, questionsOf, withQuestions, type Answer, type Question } from '../../persistence/stored-lists.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { publish } from '../../utils/events.js';
import type { SubmittedAnswer } from '../../validators/learning.validators.js';
import { analysePerformance, detectRisk } from '../aiengine/analysis.service.js';
import { checkAnswer, percentage } from './grading.js';

/** The full result, including the right answers. Everything sent to a reader goes through `shownTo` first. */
const attemptDetail = {
  omit: { answers: false },
  include: {
    assignment: { select: { id: true, title: true, type: true, topic: true, maxAttempts: true, dueDate: true, courseId: true, questions: true, course: { select: { title: true, teacherId: true } } } },
    student: { select: { regNo: true, fullName: true } },
  },
} satisfies Prisma.QuizAttemptDefaultArgs;

/** While a student can still hand in this work again, the right answers and explanations would give it away. */
export async function mayTryAgain(studentId: string, assignment: { id: string; maxAttempts: number; dueDate: Date | null }): Promise<boolean> {
  if (assignment.dueDate && assignment.dueDate < new Date()) return false;
  return (await prisma.quizAttempt.count({ where: { studentId, assignmentId: assignment.id } })) < assignment.maxAttempts;
}

type AttemptDetail = Prisma.QuizAttemptGetPayload<typeof attemptDetail>;
async function shownTo(user: AuthUser, attempt: AttemptDetail) {
  const { assignment: { questions, ...assignment }, student: { regNo, fullName }, ...result } = attempt;
  const answersHidden = user.role === 'STUDENT' && (await mayTryAgain(user.id, assignment));
  const visible = ({ answerKey, explanation, ...question }: Question) => (answersHidden ? question : { ...question, answerKey, explanation });
  return {
    ...result, assignment, student: { regNo, user: { fullName } }, answersHidden,
    // One answer per question, so within an attempt the question's id is also the answer's.
    answers: withQuestions(attempt, { questions }).map(({ question, ...answer }) => ({ id: answer.questionId, ...answer, question: visible(question) })),
  };
}

/** Sequence messages 5 to 8: submitAttempt, autoGrade, saveResult, analysePerformance. */
export async function submitAttempt(user: AuthUser, assignmentId: string, submitted: SubmittedAnswer[]) {
  const assignment = await prisma.assignment.findFirst({ where: { id: assignmentId, published: true, course: { schoolId: user.schoolId! } }, omit: { questions: false } });
  if (!assignment) throw notFound('The assignment');
  if (!(await isEnrolled(user.id, assignment.courseId))) throw forbidden('NOT_ENROLLED', 'Enrol in this course first.');
  if (assignment.dueDate && assignment.dueDate < new Date()) throw conflict('PAST_DUE', 'The due date has passed.');

  const responses = new Map(submitted.map((a) => [a.questionId, a.response]));
  const questions = questionsOf(assignment);
  const known = new Set(questions.map((q) => q.id));
  if ([...responses.keys()].some((id) => !known.has(id))) throw badRequest('VALIDATION_FAILED', 'These answers belong to another quiz.');

  const result = autoGrade(questions, responses);
  const attemptId = await saveResult(user.id, assignment, result);
  await updatePerformanceRecord(user.id, assignment.courseId);
  if (!result.complete) await publish('attempt.awaitingMarking', { attemptId });
  const recommendation = await analyse(user.id, user.schoolId!, assignment.courseId, result.complete);
  return { attempt: await shownTo(user, await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attemptId }, ...attemptDetail })), recommendation };
}

/** QuizAttempt.autoGrade(). Unanswered questions are stored as empty and earn nothing. */
function autoGrade(questions: Question[], responses: Map<string, string>) {
  const answers = questions.map((question): Answer => {
    const response = responses.get(question.id) ?? '';
    // An empty written answer needs no reading.
    const correct = question.type === 'WRITTEN' && !response.trim() ? false : checkAnswer(question, response);
    return { questionId: question.id, response, correct, marksAwarded: correct === null ? null : correct ? question.marks : 0 };
  });
  const marksAwarded = answers.reduce((sum, a) => sum + (a.marksAwarded ?? 0), 0);
  const marksTotal = questions.reduce((sum, q) => sum + q.marks, 0);
  const complete = answers.every((a) => a.correct !== null);
  return { answers, marksAwarded, marksTotal, complete, score: complete ? percentage(marksAwarded, marksTotal) : null };
}

async function saveResult(studentId: string, assignment: { id: string; maxAttempts: number }, result: ReturnType<typeof autoGrade>): Promise<string> {
  return prisma.$transaction(async (tx) => {
    // Without the lock, two requests arriving together could both see one attempt left.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${studentId}:${assignment.id}`}))`;
    const used = await tx.quizAttempt.count({ where: { studentId, assignmentId: assignment.id } });
    if (used >= assignment.maxAttempts) throw conflict('NO_ATTEMPTS_LEFT', 'You have no attempts left.');
    const attempt = await tx.quizAttempt.create({
      data: {
        studentId, assignmentId: assignment.id, attemptNumber: used + 1, status: result.complete ? 'GRADED' : 'SUBMITTED', score: result.score,
        marksAwarded: result.marksAwarded, marksTotal: result.marksTotal, gradedAt: result.complete ? new Date() : null, answers: json(result.answers),
      },
    });
    return attempt.id;
  });
}

/** Tells the student whether a recommendation is on its way, never what it says. */
async function analyse(studentId: string, schoolId: string, courseId: string, graded: boolean) {
  if (!graded) return { status: 'AWAITING_MARKING' as const };
  if (!(await isPremiumActive(schoolId))) return { status: 'PREMIUM_REQUIRED' as const };
  try {
    await analysePerformance(studentId, courseId);
    await detectRisk(studentId, courseId);
  } catch (error) {
    // The result is already saved. A failed analysis must not look like a failed submission.
    console.error('[learning] analysis failed', error);
  }
  const waiting = await prisma.recommendation.count({ where: { studentId, courseId, status: 'PENDING_REVIEW' } });
  return { status: waiting ? ('PENDING_REVIEW' as const) : ('NONE' as const) };
}

/** The student who made it, the teacher of the course, or an administrator of the school. */
export async function getAttempt(user: AuthUser, id: string) {
  const attempt = await prisma.quizAttempt.findFirst({ where: { id, student: { schoolId: user.schoolId! } }, ...attemptDetail });
  const allowed = attempt && (attempt.studentId === user.id || attempt.assignment.course.teacherId === user.id || user.role === 'SCHOOL_ADMIN');
  if (!allowed) throw notFound('The result');
  return shownTo(user, attempt);
}

export async function markAttempt(user: AuthUser, id: string, marks: { answerId: string; marksAwarded: number }[], note: string) {
  const attempt = await prisma.quizAttempt.findFirst({ where: { id, student: { schoolId: user.schoolId! } }, ...attemptDetail });
  if (!attempt) throw notFound('The result');
  if (!(await checkAssignment(user.id, attempt.assignment.courseId))) throw forbidden('COURSE_NOT_ASSIGNED', 'This course is assigned to another teacher.');
  const given = new Map(marks.map((m) => [m.answerId, m.marksAwarded]));
  const written = withQuestions(attempt, attempt.assignment).filter((a) => a.question.type === 'WRITTEN');
  const writtenIds = new Set(written.map((a) => a.questionId));
  if ([...given.keys()].some((answerId) => !writtenIds.has(answerId))) throw badRequest('VALIDATION_FAILED', 'Only written answers are marked by hand.');
  const marked = new Map(written.map((answer) => {
    const marksAwarded = given.get(answer.questionId) ?? answer.marksAwarded;
    if (marksAwarded === null) throw badRequest('MARKS_MISSING', 'Mark every written answer.');
    if (marksAwarded > answer.question.marks) throw badRequest('MARKS_TOO_HIGH', `Question ${answer.question.position} is worth ${answer.question.marks} marks.`);
    return [answer.questionId, { marksAwarded, correct: marksAwarded === answer.question.marks }];
  }));
  const answers = answersOf(attempt).map((answer) => ({ ...answer, ...marked.get(answer.questionId) }));
  const total = answers.reduce((sum, a) => sum + (a.marksAwarded ?? 0), 0);

  await prisma.quizAttempt.update({
    where: { id }, data: { answers: json(answers), status: 'GRADED', marksAwarded: total, score: percentage(total, attempt.marksTotal), gradedAt: new Date(), teacherNote: note || null },
  });
  await updatePerformanceRecord(attempt.studentId, attempt.assignment.courseId);
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'WORK_MARKED', entityType: 'QuizAttempt', entityId: id });
  await publish('attempt.marked', { attemptId: id });
  await analyse(attempt.studentId, user.schoolId!, attempt.assignment.courseId, true);
  return shownTo(user, await prisma.quizAttempt.findUniqueOrThrow({ where: { id }, ...attemptDetail }));
}
