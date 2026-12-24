import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env.js';
import { currentUser } from '../middleware/auth.js';
import { body, idParam } from '../middleware/validate.js';
import * as auth from '../services/usermanagement/auth.service.js';
import { linkedStudents, linkStudent, unlink } from '../services/usermanagement/link.service.js';
import { getProfile, updateProfile } from '../services/usermanagement/profile.service.js';
import { endSession, rotateSession, startSession, type Session } from '../services/usermanagement/session.service.js';
import { unauthorized } from '../utils/errors.js';
import { DAY_MS } from '../utils/numbers.js';
import * as schemas from '../validators/user.validators.js';

const COOKIE = 'eduai_refresh';
/** Scripts cannot read this cookie, and other sites cannot send it. */
const cookieOptions: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: env.isProduction, path: '/api/auth' };

async function sendSession(res: Response, session: Session, userId: string, status = 200): Promise<void> {
  res.cookie(COOKIE, session.refreshToken, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_DAYS * DAY_MS });
  res.status(status).json({ accessToken: session.accessToken, user: await getProfile(userId) });
}
const signIn = async (res: Response, userId: string, status = 200) => sendSession(res, await startSession(userId), userId, status);

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = body(req, schemas.loginSchema);
  await signIn(res, await auth.authenticate(email, password));
}
export const registerStudent = async (req: Request, res: Response) => signIn(res, await auth.registerStudent(body(req, schemas.registerStudentSchema)), 201);
export const registerParent = async (req: Request, res: Response) => signIn(res, await auth.registerParent(body(req, schemas.registerParentSchema)), 201);
export const registerSchool = async (req: Request, res: Response) => signIn(res, await auth.registerSchool(body(req, schemas.registerSchoolSchema)), 201);

/** No session: a teacher waits until the school approves the account. */
export async function registerTeacher(req: Request, res: Response): Promise<void> {
  await auth.registerTeacher(body(req, schemas.registerTeacherSchema));
  res.status(201).json({ status: 'PENDING' });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token: unknown = req.cookies?.[COOKIE];
  if (typeof token !== 'string') throw unauthorized('SESSION_EXPIRED', 'Your session has ended. Sign in again.');
  try {
    const { userId, ...session } = await rotateSession(token);
    await sendSession(res, session, userId);
  } catch (error) {
    res.clearCookie(COOKIE, cookieOptions);
    throw error;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token: unknown = req.cookies?.[COOKIE];
  if (typeof token === 'string') await endSession(token);
  res.clearCookie(COOKIE, cookieOptions).sendStatus(204);
}

export async function me(req: Request, res: Response): Promise<void> {
  res.json({ user: await getProfile(currentUser(req).id) });
}
export async function updateMe(req: Request, res: Response): Promise<void> {
  const { id } = currentUser(req);
  await updateProfile(id, body(req, schemas.profileSchema));
  res.json({ user: await getProfile(id) });
}
export async function changePassword(req: Request, res: Response): Promise<void> {
  const { currentPassword, newPassword } = body(req, schemas.changePasswordSchema);
  await auth.changePassword(currentUser(req).id, currentPassword, newPassword);
  res.clearCookie(COOKIE, cookieOptions).sendStatus(204);
}

// ───────────── Parent links ─────────────
export async function listLinks(req: Request, res: Response): Promise<void> {
  res.json({ students: await linkedStudents(currentUser(req).id) });
}
export async function createLink(req: Request, res: Response): Promise<void> {
  const { id } = currentUser(req);
  await linkStudent(id, body(req, schemas.linkSchema));
  res.status(201).json({ students: await linkedStudents(id) });
}
export async function removeLink(req: Request, res: Response): Promise<void> {
  const { id } = currentUser(req);
  await unlink({ id: idParam(req), parentId: id }, id);
  res.sendStatus(204);
}
