import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const limiter = (minutes: number, limit: number, keyByUser = false) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest || env.RATE_LIMITS === 'off',
    ...(keyByUser ? { keyGenerator: (req) => req.user!.id } : {}),
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Wait a few minutes and try again.' } });
    },
  });

/** A whole school often shares one address, so the general limit is generous. */
export const generalLimit = limiter(1, 1200);
export const signInLimit = limiter(15, 60);
export const linkLimit = limiter(15, 10, true);
export const tutorLimit = limiter(1, 15, true);
