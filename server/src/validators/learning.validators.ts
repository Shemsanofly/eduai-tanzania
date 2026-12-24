import { z } from 'zod';
import { language, text } from './common.js';

const answers = z.array(z.object({ questionId: z.uuid(), response: z.string().max(10_000) })).max(100);
export const attemptSchema = z.object({ answers });
export const practiceSchema = z.object({ courseId: z.uuid(), topic: text(80) });
export const practiceCheckSchema = z.object({ answers: answers.min(1) });
export const markSchema = z.object({
  marks: z.array(z.object({ answerId: z.uuid(), marksAwarded: z.coerce.number().min(0).max(100) })).max(100), note: z.string().trim().max(2000).default(''),
});
/** A rejection without a reason would teach nobody anything, so the reason is required. */
export const reviewSchema = z
  .object({ decision: z.enum(['APPROVED', 'REJECTED']), reason: z.string().trim().max(1000).optional(), content: text(2000).optional() })
  .refine((v) => v.decision === 'APPROVED' || !!v.reason, { path: ['reason'], message: 'Give a reason' });
export const editRecommendationSchema = z.object({ content: text(2000) });
export const reviewListSchema = z.object({ status: z.enum(['PENDING', 'DECIDED']).default('PENDING') });
export const askSchema = z.object({ question: text(2000), language: language.default('EN'), conversationId: z.uuid().optional() });

export type SubmittedAnswer = z.infer<typeof answers>[number];
