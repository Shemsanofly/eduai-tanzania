import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../persistence/prisma.js';
import { json, sessionsOf, type StoredSession } from '../../persistence/stored-lists.js';
import { unauthorized } from '../../utils/errors.js';
import { addDays } from '../../utils/numbers.js';
import { familyOf, hashToken, newRefreshToken, signAccessToken } from '../../utils/tokens.js';

export interface Session {
  accessToken: string;
  refreshToken: string;
}

/** Two tabs may refresh with the same cookie at the same moment. That is not theft. */
const REUSE_GRACE_MS = 30_000;

const stillWorks = (session: StoredSession) =>
  new Date(session.expiresAt) > new Date() && (!session.replacedAt || Date.now() - new Date(session.replacedAt).getTime() <= REUSE_GRACE_MS);

/** Changes the sessions of one person. The lock makes two requests with the same cookie wait for each other. */
async function changeSessions(userId: string, change: (sessions: StoredSession[]) => StoredSession[]): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { sessions: true } });
    await tx.user.update({ where: { id: userId }, data: { sessions: json(change(sessionsOf(user))) } });
  });
}

const ownerOf = (familyId: string) => prisma.user.findFirst({ where: { sessions: { array_contains: [{ familyId }] } }, select: { id: true } });

function newSession(familyId: string): { refreshToken: string; stored: StoredSession } {
  const refreshToken = newRefreshToken(familyId);
  return { refreshToken, stored: { familyId, tokenHash: hashToken(refreshToken), expiresAt: addDays(new Date(), env.REFRESH_TOKEN_DAYS).toISOString(), replacedAt: null } };
}

export async function startSession(userId: string): Promise<Session> {
  const { refreshToken, stored } = newSession(randomUUID());
  await changeSessions(userId, (sessions) => [...sessions.filter(stillWorks), stored]);
  return { accessToken: signAccessToken(userId), refreshToken };
}

export async function rotateSession(refreshToken: string): Promise<Session & { userId: string }> {
  const ended = unauthorized('SESSION_EXPIRED', 'Your session has ended. Sign in again.');
  const familyId = familyOf(refreshToken);
  const owner = await ownerOf(familyId);
  if (!owner) throw ended;
  const next = newSession(familyId);
  let accepted = false;
  await changeSessions(owner.id, (sessions) => {
    const working = sessions.filter(stillWorks);
    const used = working.find((session) => session.tokenHash === hashToken(refreshToken));
    // The session exists but this token no longer works: it was used before. Assume it was stolen and end the whole session.
    if (!used) return working.filter((session) => session.familyId !== familyId);
    accepted = true;
    used.replacedAt ??= new Date().toISOString();
    return [...working, next.stored];
  });
  if (!accepted) throw ended;
  return { userId: owner.id, accessToken: signAccessToken(owner.id), refreshToken: next.refreshToken };
}

export async function endSession(refreshToken: string): Promise<void> {
  const familyId = familyOf(refreshToken);
  const owner = await ownerOf(familyId);
  if (owner) await changeSessions(owner.id, (sessions) => sessions.filter((session) => session.familyId !== familyId));
}

export async function endAllSessions(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { sessions: [] } });
}

/** For people who do not come back. Everybody else's list is cleaned whenever it changes. */
export async function removeOldSessions(): Promise<void> {
  const vars = JSON.stringify({ now: new Date().toISOString() });
  await prisma.$executeRaw`
    UPDATE "User" SET "sessions" = jsonb_path_query_array("sessions", '$[*] ? (@.expiresAt > $now)', ${vars}::jsonb)
    WHERE jsonb_path_exists("sessions", '$[*] ? (@.expiresAt <= $now)', ${vars}::jsonb)`;
}
