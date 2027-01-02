import { randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * The lists a row keeps in a Json column, because nobody ever reads them without that row.
 * PostgreSQL cannot know these types, so this is the one place that names them. Dates are ISO text.
 */
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'NUMERIC' | 'SHORT_ANSWER' | 'WRITTEN';
export type ActivityKind = 'REVISIT_TOPIC' | 'READ_MATERIAL' | 'PRACTICE_QUESTIONS' | 'REVISION_EXERCISE' | 'NEXT_TOPIC' | 'EXPLORE_INTEREST';

/** Assignment.questions */
export interface Question {
  id: string;
  position: number;
  type: QuestionType;
  text: string;
  /** Only for MULTIPLE_CHOICE. */
  options: string[];
  /** MULTIPLE_CHOICE: option index, TRUE_FALSE: "true"/"false", NUMERIC: number, SHORT_ANSWER: accepted answers separated by "|". */
  answerKey: string;
  explanation: string;
  topic: string;
  marks: number;
}
/** QuizAttempt.answers. `correct` and `marksAwarded` are null until a teacher marks a written answer. */
export interface Answer {
  questionId: string;
  response: string;
  correct: boolean | null;
  marksAwarded: number | null;
}
/** Recommendation.activities */
export interface Activity {
  id: string;
  position: number;
  kind: ActivityKind;
  topic: string;
  materialId: string | null;
  assignmentId: string | null;
  completedAt: string | null;
}
/** Enrollment.materialProgress, by material id. */
export type MaterialProgress = Record<string, { openedAt: string; completedAt: string | null }>;
/** User.sessions: the refresh tokens that still work. `familyId` is one sign-in on one device. */
export interface StoredSession {
  familyId: string;
  tokenHash: string;
  expiresAt: string;
  replacedAt: string | null;
}
/** User.termReports, oldest first. `data` is the report as the family saw it on that day. */
export interface TermReport {
  id: string;
  term: string;
  publishedAt: string;
  data: unknown;
}

export const questionsOf = (row: { questions: Prisma.JsonValue }) => row.questions as unknown as Question[];
export const answersOf = (row: { answers: Prisma.JsonValue }) => row.answers as unknown as Answer[];
export const activitiesOf = (row: { activities: Prisma.JsonValue }) => row.activities as unknown as Activity[];
export const progressOf = (row: { materialProgress: Prisma.JsonValue }) => row.materialProgress as unknown as MaterialProgress;
export const sessionsOf = (row: { sessions: Prisma.JsonValue }) => row.sessions as unknown as StoredSession[];
export const termReportsOf = (row: { termReports: Prisma.JsonValue }) => row.termReports as unknown as TermReport[];

/** For writing any of these lists. */
export const json = (value: object) => value as Prisma.InputJsonValue;

/** Each question gets its own id and its place in the list. */
export const newQuestions = (questions: (Omit<Question, 'id' | 'position' | 'options' | 'answerKey' | 'explanation' | 'marks'> & Partial<Question>)[]): Question[] =>
  questions.map((question, index) => ({ options: [], answerKey: '', explanation: '', marks: 1, ...question, id: randomUUID(), position: index + 1 }));

/** The answers of one attempt, each with the question it belongs to. The database refuses an answer without one. */
export function withQuestions(attempt: { answers: Prisma.JsonValue }, assignment: { questions: Prisma.JsonValue }): (Answer & { question: Question })[] {
  const byId = new Map(questionsOf(assignment).map((question) => [question.id, question]));
  return answersOf(attempt).map((answer) => ({ ...answer, question: byId.get(answer.questionId)! }));
}
