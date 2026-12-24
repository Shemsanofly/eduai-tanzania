import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
loadDotenv({ path: path.resolve(serverRoot, '../.env'), quiet: true });

const blankToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);
const isTest = process.env.NODE_ENV === 'test' || !!process.env.VITEST;

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().min(1),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_MINUTES: z.coerce.number().positive().default(15),
  REFRESH_TOKEN_DAYS: z.coerce.number().positive().default(7),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_DOCUMENT_MB: z.coerce.number().positive().default(15),
  MAX_VIDEO_MB: z.coerce.number().positive().default(80),
  ANTHROPIC_API_KEY: z.preprocess(blankToUndefined, z.string().optional()),
  AI_MODEL: z.preprocess(blankToUndefined, z.string().optional()),
  PAYMENT_GATEWAY: z.string().default('sandbox'),
  PAYMENT_CALLBACK_SECRET: z.string().min(32, 'PAYMENT_CALLBACK_SECRET must be at least 32 characters'),
  SMS_PROVIDER: z.string().default('sandbox'),
  /** Turned off by the automated browser tests, which sign in many times a minute. */
  RATE_LIMITS: z.enum(['on', 'off']).default('on'),
});

const parsed = schema.safeParse({
  ...process.env,
  ...(isTest ? { DATABASE_URL: process.env.TEST_DATABASE_URL, NODE_ENV: 'test' } : {}),
});

if (!parsed.success) {
  const problems = parsed.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`).join('\n');
  throw new Error(`The environment is not configured. Copy .env.example to .env and check:\n${problems}`);
}

if (parsed.data.NODE_ENV === 'production' && /replace-me/.test(parsed.data.JWT_SECRET + parsed.data.PAYMENT_CALLBACK_SECRET)) {
  throw new Error('JWT_SECRET and PAYMENT_CALLBACK_SECRET still hold their example values.');
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest,
  uploadDir: path.resolve(serverRoot, parsed.data.UPLOAD_DIR),
};
