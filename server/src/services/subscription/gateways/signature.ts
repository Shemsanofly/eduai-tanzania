import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../../config/env.js';

interface Callback {
  reference: string;
  status: string;
}
export const signCallback = ({ reference, status }: Callback): string =>
  createHmac('sha256', env.PAYMENT_CALLBACK_SECRET).update(`${reference}|${status}`).digest('hex');

export function isSigned(callback: Callback, signature: string | undefined): boolean {
  const [given, expected] = [Buffer.from(signature ?? ''), Buffer.from(signCallback(callback))];
  return given.length === expected.length && timingSafeEqual(given, expected);
}
