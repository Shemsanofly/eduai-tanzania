import { z } from 'zod';

export const language = z.enum(['EN', 'SW']);
export const text = (max: number, min = 1) => z.string().trim().min(min, 'Required').max(max);
export const topics = z.array(text(80)).max(30).transform((list) => [...new Set(list)]);

/** Accepts 0754 123 456, 754123456, 255754123456 and +255754123456. Stores +255754123456. */
export const tanzanianPhone = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, '').replace(/^(\+?255|0)/, ''))
  .refine((value) => /^[67]\d{8}$/.test(value), 'Enter a Tanzanian mobile number, for example 0754 123 456')
  .transform((value) => `+255${value}`);
