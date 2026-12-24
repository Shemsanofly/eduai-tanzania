import type { Request } from 'express';
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';
import { env } from '../config/env.js';

const limiter = (minutes: number, limit: number, options: Partial<Options> = {}) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.RATE_LIMITS === 'off',
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Wait a few minutes and try again.' } });
    },
    ...options,
  });
const byUser: Partial<Options> = { keyGenerator: (req) => req.user!.id };

/** A whole school often shares one address, so the limits per address are generous. */
export const generalLimit = limiter(1, 1200);
export const signInLimit = limiter(15, 300);
export const linkLimit = limiter(15, 10, byUser);
export const tutorLimit = limiter(1, 15, byUser);

/**
 * What stops guessing is the limit per account, and only failures count. The first limit is per account and address,
 * so a classmate cannot lock somebody out from another place. The second is per account alone, against many addresses.
 */
const account = (req: Request) => String((req.body as { email?: unknown } | undefined)?.email ?? '').trim().toLowerCase();
export const failedSignInLimits = [
  limiter(15, 10, { skipSuccessfulRequests: true, keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')} ${account(req)}` }),
  limiter(15, 50, { skipSuccessfulRequests: true, keyGenerator: account }),
];
