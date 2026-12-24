import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../generated/prisma/client.js';
import { findActiveUser, type AuthUser } from '../persistence/user.repository.js';
import { isPremiumActive } from '../persistence/access.repository.js';
import { AppError, forbidden, unauthorized } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/tokens.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * The account is read from the database on every request, so suspending a user or a school
 * takes effect at once instead of when the token runs out.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw unauthorized('NOT_SIGNED_IN', 'Sign in to continue.');
  const userId = verifyAccessToken(header.slice(7));
  const user = await findActiveUser(userId);
  if (!user) throw unauthorized('NOT_SIGNED_IN', 'Sign in to continue.');
  req.user = user;
  next();
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!roles.includes(currentUser(req).role)) throw forbidden('ROLE_NOT_ALLOWED', 'Your role cannot do this.');
    next();
  };

export function requirePlatformOperator(req: Request, _res: Response, next: NextFunction): void {
  if (!currentUser(req).platformOperator) throw forbidden('ROLE_NOT_ALLOWED', 'Only EduAI platform staff can do this.');
  next();
}

/** Business rule 7: premium AI answers only while the school has a verified, unexpired subscription. */
export async function requirePremium(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const { schoolId } = currentUser(req);
  if (!schoolId || !(await isPremiumActive(schoolId))) {
    throw new AppError(402, 'PREMIUM_REQUIRED', 'Your school needs an active subscription to use AI services.');
  }
  next();
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw unauthorized('NOT_SIGNED_IN', 'Sign in to continue.');
  return req.user;
}

/** For routes whose role always has a school. */
export function currentSchoolId(req: Request): string {
  const { schoolId } = currentUser(req);
  if (!schoolId) throw forbidden('NO_SCHOOL', 'This account does not belong to a school.');
  return schoolId;
}
