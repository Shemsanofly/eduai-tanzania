import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../persistence/prisma.js';
import { unauthorized } from '../../utils/errors.js';
import { addDays } from '../../utils/numbers.js';
import { hashToken, newRefreshToken, signAccessToken } from '../../utils/tokens.js';

export interface Session {
  accessToken: string;
  refreshToken: string;
}

/** Two tabs may refresh with the same cookie at the same moment. That is not theft. */
const REUSE_GRACE_MS = 30_000;

export async function startSession(userId: string, familyId: string = randomUUID()): Promise<Session> {
  const refreshToken = newRefreshToken();
  await prisma.refreshToken.create({
    data: { userId, familyId, tokenHash: hashToken(refreshToken), expiresAt: addDays(new Date(), env.REFRESH_TOKEN_DAYS) },
  });
  return { accessToken: signAccessToken(userId), refreshToken };
}

export async function rotateSession(refreshToken: string): Promise<Session & { userId: string }> {
  const ended = unauthorized('SESSION_EXPIRED', 'Your session has ended. Sign in again.');
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) throw ended;
  if (stored.replacedAt && Date.now() - stored.replacedAt.getTime() > REUSE_GRACE_MS) {
    // An already used token came back: assume it was stolen and end the whole session.
    await prisma.refreshToken.updateMany({ where: { familyId: stored.familyId }, data: { revokedAt: new Date() } });
    throw ended;
  }
  if (!stored.replacedAt) await prisma.refreshToken.update({ where: { id: stored.id }, data: { replacedAt: new Date() } });
  return { userId: stored.userId, ...(await startSession(stored.userId, stored.familyId)) };
}

export async function endSession(refreshToken: string): Promise<void> {
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
  if (stored) await prisma.refreshToken.updateMany({ where: { familyId: stored.familyId }, data: { revokedAt: new Date() } });
}

export async function endAllSessions(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function removeOldSessions(): Promise<void> {
  await prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
