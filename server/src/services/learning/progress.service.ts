import type { Prisma } from '../../generated/prisma/client.js';
import { isEnrolled } from '../../persistence/access.repository.js';
import { getLearningHistory } from '../../persistence/performance.repository.js';
import { prisma } from '../../persistence/prisma.js';
import { forbidden } from '../../utils/errors.js';
import { mean, round1 } from '../../utils/numbers.js';
import type { SubmittedAnswer } from '../../validators/learning.validators.js';
import { checkAnswer } from './grading.js';

const averageOf = (history: { average: number | null }[]) => {
  const values = history.flatMap((h) => (h.average === null ? [] : [h.average]));
  return values.length ? round1(mean(values)) : null;
};

export async function studentDashboard(studentId: string) {
  const now = new Date();
  const [history, upcoming, recent, plans] = await Promise.all([
    getLearningHistory(studentId),
    prisma.assignment.findMany({
      where: { published: true, dueDate: { gt: now }, course: { enrollments: { some: { studentId } } }, attempts: { none: { studentId } } },
      orderBy: { dueDate: 'asc' }, take: 6, select: { id: true, title: true, type: true, dueDate: true, course: { select: { title: true } } },
    }),
    prisma.quizAttempt.findMany({
      where: { studentId }, orderBy: { submittedAt: 'desc' }, take: 6,
      select: { id: true, status: true, score: true, submittedAt: true, assignment: { select: { title: true, course: { select: { title: true } } } } },
    }),
    prisma.recommendation.findMany({
      where: { studentId, status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, take: 3,
      select: { id: true, content: true, expiresAt: true, course: { select: { title: true } }, activities: { select: { completedAt: true } } },
    }),
  ]);
  return {
    stats: {
      courses: history.length, average: averageOf(history), progress: history.length ? Math.round(mean(history.map((h) => h.progress))) : 0,
      completedWork: history.reduce((sum, h) => sum + h.assignmentsDone, 0), missed: history.reduce((sum, h) => sum + h.missed.length, 0),
    },
    courses: history.map(({ courseId, title, subject, progress, average, trend }) => ({ courseId, title, subject, progress, average, trend })),
    timeline: history.flatMap((h) => h.results.map((r) => ({ at: r.at, score: r.score, title: r.title, course: h.title }))).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(-12),
    upcoming, recent,
    recommendations: plans.map(({ activities, ...plan }) => ({ ...plan, done: activities.filter((a) => a.completedAt).length, total: activities.length })),
  };
}

export async function performanceHistory(studentId: string) {
  const [courses, attempts] = await Promise.all([
    getLearningHistory(studentId),
    prisma.quizAttempt.findMany({
      where: { studentId }, orderBy: { submittedAt: 'desc' }, take: 100,
      select: { id: true, attemptNumber: true, status: true, score: true, marksAwarded: true, marksTotal: true, submittedAt: true, assignment: { select: { title: true, type: true, course: { select: { title: true } } } } },
    }),
  ]);
  return { average: averageOf(courses), courses, attempts };
}

/** Practice reuses the questions of work the student has handed in and cannot do again, so it never reveals the answers of open work. */
async function finishedWork(studentId: string, courseId?: string) {
  const work = await prisma.assignment.findMany({
    where: { courseId, attempts: { some: { studentId } } },
    select: { id: true, maxAttempts: true, dueDate: true, _count: { select: { attempts: { where: { studentId } } } } },
  });
  const now = new Date();
  const done = work.filter((w) => w._count.attempts >= w.maxAttempts || (w.dueDate && w.dueDate < now));
  return { assignmentId: { in: done.map((w) => w.id) }, answers: { some: { attempt: { studentId } } }, type: { not: 'WRITTEN' } } satisfies Prisma.QuestionWhereInput;
}

export async function practiceQuestions(studentId: string, courseId: string, topic: string) {
  if (!(await isEnrolled(studentId, courseId))) throw forbidden('NOT_ENROLLED', 'Enrol in this course first.');
  const questions = await prisma.question.findMany({
    where: { ...(await finishedWork(studentId, courseId)), topic: { equals: topic, mode: 'insensitive' } },
    select: { id: true, type: true, text: true, options: true, marks: true, answers: { where: { attempt: { studentId } }, orderBy: { attempt: { submittedAt: 'desc' } }, take: 1, select: { correct: true } } },
  });
  // Questions answered wrongly last time come first.
  return questions.sort((a, b) => Number(a.answers[0]?.correct ?? false) - Number(b.answers[0]?.correct ?? false)).slice(0, 8).map(({ answers: _answers, ...question }) => question);
}

export async function checkPractice(studentId: string, answers: SubmittedAnswer[]) {
  const questions = await prisma.question.findMany({ where: { id: { in: answers.map((a) => a.questionId) }, ...(await finishedWork(studentId)) } });
  const byId = new Map(questions.map((q) => [q.id, q]));
  return answers.map(({ questionId, response }) => {
    const question = byId.get(questionId);
    if (!question) throw forbidden('NOT_ALLOWED', 'You can only practise questions of work you have finished.');
    return { questionId, correct: checkAnswer(question, response) === true, answerKey: question.answerKey, explanation: question.explanation };
  });
}
