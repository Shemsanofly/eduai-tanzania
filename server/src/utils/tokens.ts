import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { unauthorized } from './errors.js';

const OPTIONS = { issuer: 'eduai-tanzania', audience: 'eduai-web', algorithm: 'HS256' } as const;

export const signAccessToken = (userId: string): string =>
  jwt.sign({}, env.JWT_SECRET, { ...OPTIONS, subject: userId, expiresIn: env.ACCESS_TOKEN_MINUTES * 60 });

export function verifyAccessToken(token: string): string {
  try {
    const { algorithm, ...claims } = OPTIONS;
    const payload = jwt.verify(token, env.JWT_SECRET, { ...claims, algorithms: [algorithm] });
    if (typeof payload === 'object' && payload.sub) return payload.sub;
  } catch {
    // Falls through: an expired and a forged token get the same answer.
  }
  throw unauthorized('SESSION_EXPIRED', 'Your session has ended. Sign in again.');
}

/** Names its session, so a token that was used before can be told from one that never existed. */
export const newRefreshToken = (familyId: string): string => `${familyId}.${randomBytes(48).toString('base64url')}`;
export const familyOf = (refreshToken: string): string => refreshToken.split('.', 1)[0]!;
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
