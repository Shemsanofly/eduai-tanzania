import { z } from 'zod';
import { language, text, topics } from './common.js';

export const courseSchema = z.object({
  title: text(120, 2), subject: text(80), form: z.coerce.number().int().min(1).max(6),
  description: z.string().trim().max(2000).default(''), topics: topics.default([]),
  /** Used by administrators, who create courses for a teacher. Teachers always create their own. */
  teacherId: z.uuid().optional(),
});
export const courseChangesSchema = z.object({
  title: text(120, 2), subject: text(80), form: z.coerce.number().int().min(1).max(6), description: z.string().trim().max(2000), topics, active: z.boolean(),
}).partial();
export const reassignSchema = z.object({ teacherId: z.uuid() });

const materialBase = { title: text(160), topic: text(80), description: z.string().trim().max(1000).default('') };
export const materialSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('NOTE'), ...materialBase, body: text(50_000) }),
  z.object({ type: z.literal('LINK'), ...materialBase, url: z.url({ protocol: /^https?$/ }).max(1000) }),
  z.object({ type: z.literal('DOCUMENT'), ...materialBase }),
  z.object({ type: z.literal('VIDEO'), ...materialBase }),
]);
export const materialChangesSchema = z.object({ title: text(160), topic: text(80), description: z.string().trim().max(1000), body: text(50_000) }).partial();
export const progressSchema = z.object({ completed: z.boolean().default(false) });

const isNumber = (value: string) => value.trim() !== '' && Number.isFinite(Number(value));
export const questionSchema = z
  .object({
    type: z.enum(['MULTIPLE_CHOICE', 'TRUE_FALSE', 'NUMERIC', 'SHORT_ANSWER', 'WRITTEN']),
    text: text(2000), options: z.array(text(500)).max(8).default([]), answerKey: z.string().trim().max(500).default(''),
    explanation: z.string().trim().max(2000).default(''), topic: text(80), marks: z.coerce.number().int().min(1).max(100).default(1),
  })
  .superRefine((q, ctx) => {
    const problem = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (q.type === 'MULTIPLE_CHOICE') {
      if (q.options.length < 2) problem('options', 'Give at least two options');
      if (!/^\d+$/.test(q.answerKey) || Number(q.answerKey) >= q.options.length) problem('answerKey', 'Choose the right option');
    }
    if (q.type === 'TRUE_FALSE' && !['true', 'false'].includes(q.answerKey)) problem('answerKey', 'Choose true or false');
    if (q.type === 'NUMERIC' && !isNumber(q.answerKey)) problem('answerKey', 'The answer must be a number');
    if (q.type === 'SHORT_ANSWER' && !q.answerKey) problem('answerKey', 'Give at least one accepted answer');
  })
  .transform((q) => ({ ...q, options: q.type === 'MULTIPLE_CHOICE' ? q.options : [], answerKey: q.type === 'WRITTEN' ? '' : q.answerKey }));

export const assignmentSchema = z.object({
  type: z.enum(['QUIZ', 'ASSIGNMENT']), title: text(160), topic: text(80), instructions: z.string().trim().max(4000).default(''),
  maxAttempts: z.coerce.number().int().min(1).max(10).default(1), questions: z.array(questionSchema).max(60).default([]),
});
export const assignmentChangesSchema = z.object({
  title: text(160), topic: text(80), instructions: z.string().trim().max(4000), maxAttempts: z.coerce.number().int().min(1).max(10),
  questions: z.array(questionSchema).min(1, 'Add at least one question').max(60),
}).partial();
export const publishSchema = z.object({ dueDate: z.iso.datetime({ offset: true }).transform((v) => new Date(v)).refine((d) => d > new Date(), 'Choose a date in the future') });
export const quizDraftSchema = z.object({ topic: text(80, 2), language: language.default('EN'), count: z.coerce.number().int().min(1).max(15).default(5) });

export const lessonPlanRequestSchema = z.object({ topic: text(80, 2), language: language.default('EN'), minutes: z.coerce.number().int().min(30).max(160).multipleOf(5).default(40) });
const line = z.string().trim().min(1).max(2000);
export const lessonPlanChangesSchema = z.object({
  topic: text(80, 2),
  content: z.object({
    objectives: z.array(line).min(1).max(12), resources: z.array(line).max(20),
    stages: z.array(z.object({ name: text(80), minutes: z.coerce.number().int().min(1).max(160), teacher: line, students: line })).min(1).max(8),
    assessment: z.string().trim().max(2000), homework: z.string().trim().max(2000),
  }),
}).partial();

export type CourseInput = z.infer<typeof courseSchema>;
export type MaterialInput = z.infer<typeof materialSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
export type AssignmentChanges = z.infer<typeof assignmentChangesSchema>;
