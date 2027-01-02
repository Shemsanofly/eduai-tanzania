import type { AttemptStatus, Prisma } from '../generated/prisma/client.js';
import { clamp, mean, round1 } from '../utils/numbers.js';
import { forStudents } from './material.repository.js';
import { prisma } from './prisma.js';
import { progressOf, withQuestions } from './stored-lists.js';

export interface TopicMastery {
  topic: string;
  /** 0-100, recent answers count more. Null when nothing has been answered yet. */
  mastery: number | null;
  answered: number;
}

export interface CourseHistory {
  courseId: string;
  title: string;
  subject: string;
  topics: TopicMastery[];
  /** Best graded result of each piece of work, oldest first. */
  results: { assignmentId: string; title: string; topic: string; score: number; at: Date }[];
  average: number | null;
  /** Recent average minus earlier average, in percentage points. Null with fewer than two results. */
  trend: number | null;
  assignmentsTotal: number;
  assignmentsDone: number;
  /** Past the due date with nothing handed in. */
  missed: { id: string; title: string; dueDate: Date }[];
  /** Work past its due date, handed in or not. */
  assignmentsDue: number;
  materialsTotal: number;
  materialsDone: number;
  progress: number;
}

/** Each older attempt counts a quarter less than the one after it. */
const RECENCY = 0.75;

/**
 * Sequence message 9: getLearningHistory(). One entry per enrolled course.
 * Everything the platform shows about a student's performance is derived here, so dashboards,
 * reports and the AI engine can never disagree.
 */
export async function getLearningHistory(studentId: string, courseId?: string): Promise<CourseHistory[]> {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, courseId },
    // By title as well: a whole class is often enrolled at the same moment.
    orderBy: [{ createdAt: 'asc' }, { course: { title: 'asc' } }],
    select: {
      createdAt: true, materialProgress: true,
      course: {
        select: {
          id: true, title: true, subject: true, topics: true,
          materials: { where: forStudents, select: { id: true } },
          assignments: {
            where: { published: true }, orderBy: { createdAt: 'asc' },
            select: {
              id: true, title: true, topic: true, dueDate: true, questions: true,
              attempts: { where: { studentId }, orderBy: { submittedAt: 'asc' }, select: { status: true, score: true, submittedAt: true, answers: true } },
            },
          },
        },
      },
    },
  });

  return enrollments.map(({ course: { assignments, ...course }, createdAt: enrolledAt, ...enrollment }) => {
    const now = new Date();
    // Work that closed before the student joined was never theirs to do.
    const work = assignments.filter((a) => a.attempts.length > 0 || !a.dueDate || a.dueDate > enrolledAt);
    const due = work.filter((a) => a.dueDate && a.dueDate < now);
    const results = work
      .flatMap((assignment) => {
        const graded = assignment.attempts.filter((a) => a.status === ('GRADED' satisfies AttemptStatus) && a.score !== null);
        if (!graded.length) return [];
        const best = graded.reduce((a, b) => (b.score! > a.score! ? b : a));
        return [{ assignmentId: assignment.id, title: assignment.title, topic: assignment.topic, score: round1(best.score!), at: best.submittedAt }];
      })
      .sort((a, b) => a.at.getTime() - b.at.getTime());

    const assignmentsDone = work.filter((a) => a.attempts.length > 0).length;
    const progress = progressOf(enrollment);
    const materialsDone = course.materials.filter((m) => progress[m.id]?.completedAt).length;
    const total = work.length + course.materials.length;
    return {
      courseId: course.id, title: course.title, subject: course.subject,
      topics: topicMastery(course.topics, work.flatMap((a) => a.attempts.map((attempt) => ({ ...attempt, answers: withQuestions(attempt, a) })))),
      results,
      average: results.length ? round1(mean(results.map((r) => r.score))) : null,
      trend: trendOf(results.map((r) => r.score)),
      assignmentsTotal: work.length, assignmentsDone, assignmentsDue: due.length,
      missed: due.filter((a) => a.attempts.length === 0).map((a) => ({ id: a.id, title: a.title, dueDate: a.dueDate! })),
      materialsTotal: course.materials.length, materialsDone,
      progress: total ? Math.round(((assignmentsDone + materialsDone) / total) * 100) : 0,
    };
  });
}

/** The newer half of the results against the older half. */
export function trendOf(scores: number[]): number | null {
  if (scores.length < 2) return null;
  const recent = scores.slice(-Math.min(3, Math.floor(scores.length / 2)));
  const earlier = scores.slice(0, scores.length - recent.length);
  return round1(mean(recent) - mean(earlier));
}

interface AnsweredAttempt {
  submittedAt: Date;
  answers: { marksAwarded: number | null; question: { topic: string; marks: number } }[];
}

/** Teachers write one topic in several ways. "algebra " and "Algebra" are the same topic. */
export const topicKey = (topic: string) => topic.trim().toLowerCase();

export function topicMastery(courseTopics: string[], attempts: AnsweredAttempt[]): TopicMastery[] {
  const totals = new Map<string, { topic: string; earned: number; possible: number; answered: number; rank: number }>();
  const entryFor = (topic: string) => {
    const key = topicKey(topic);
    if (!totals.has(key)) totals.set(key, { topic, earned: 0, possible: 0, answered: 0, rank: 0 });
    return totals.get(key)!;
  };
  courseTopics.forEach(entryFor);
  const newestFirst = [...attempts].sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
  for (const attempt of newestFirst) {
    const seen = new Set<ReturnType<typeof entryFor>>();
    for (const { marksAwarded, question } of attempt.answers) {
      if (marksAwarded === null) continue;
      const entry = entryFor(question.topic);
      const weight = RECENCY ** entry.rank;
      entry.earned += marksAwarded * weight;
      entry.possible += question.marks * weight;
      entry.answered += 1;
      seen.add(entry);
    }
    for (const entry of seen) entry.rank += 1;
  }
  return [...totals.values()].map(({ topic, earned, possible, answered }) => ({
    topic, answered, mastery: possible ? Math.round(clamp((earned / possible) * 100, 0, 100)) : null,
  }));
}

/** PerformanceRecord.update(score): the stored average behind school and course statistics. */
export async function updatePerformanceRecord(studentId: string, courseId: string): Promise<void> {
  const [history] = await getLearningHistory(studentId, courseId);
  if (!history) return;
  await prisma.enrollment.updateMany({ where: { studentId, courseId }, data: { average: history.average ?? 0, gradedCount: history.results.length } });
}

/** Every marked answer to this work, with its question: what topic statistics are made of. */
export async function markedAnswers(where: Prisma.AssignmentWhereInput) {
  const work = await prisma.assignment.findMany({ where, orderBy: { createdAt: 'asc' }, select: { questions: true, attempts: { select: { answers: true } } } });
  return work.flatMap((assignment) => assignment.attempts.flatMap((attempt) => withQuestions(attempt, assignment)))
    .flatMap(({ marksAwarded, question }) => (marksAwarded === null ? [] : [{ marksAwarded, question }]));
}
