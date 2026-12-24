import { z } from 'zod';
import { tanzanianPhone } from './common.js';

const payment = { provider: z.enum(['MPESA', 'AIRTEL_MONEY', 'TIGO_PESA']), phone: tanzanianPhone };
const planCode = z.string().trim().min(1).max(40);
export const subscribeSchema = z.object({ planCode, ...payment });
export const retrySchema = z.object(payment);
export const callbackSchema = z.object({ reference: z.string().min(1).max(60), status: z.string().max(40) });
export const pinSchema = z.object({ reference: z.string().min(1).max(60), outcome: z.enum(['PAY', 'DECLINE', 'WRONG_AMOUNT']) });
export type PaymentRequest = z.infer<typeof retrySchema>;
