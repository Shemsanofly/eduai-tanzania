import { z } from 'zod';
import { text } from './common.js';

export const alertReviewSchema = z
  .object({ decision: z.enum(['APPROVED', 'REJECTED']), reason: z.string().trim().max(1000).optional(), message: text(1000).optional(), messageSw: text(1000).optional() })
  .refine((v) => v.decision === 'APPROVED' || !!v.reason, { path: ['reason'], message: 'Give a reason' });
export const newMessageSchema = z.object({ studentId: z.uuid(), teacherId: z.uuid(), body: text(4000) });
export const parentMessageSchema = z.object({ studentId: z.uuid(), parentId: z.uuid(), body: text(4000) });
export const replySchema = z.object({ body: text(4000) });
export const feedbackSchema = z.object({ studentId: z.uuid(), courseId: z.uuid(), body: text(2000) });
export const termSchema = z.object({ term: text(40, 3) });
