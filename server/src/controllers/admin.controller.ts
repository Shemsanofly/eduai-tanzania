import type { Request, Response } from 'express';
import { z } from 'zod';
import { currentSchoolId, currentUser } from '../middleware/auth.js';
import { body, idParam, query } from '../middleware/validate.js';
import { schoolReport } from '../services/monitoring/report.service.js';
import { currentSubscription } from '../services/subscription/subscription.service.js';
import * as admin from '../services/usermanagement/admin.service.js';
import { linkByAdmin, renewLinkCode, schoolLinks, unlink } from '../services/usermanagement/link.service.js';
import * as schemas from '../validators/user.validators.js';

const pageSchema = z.object({ page: z.coerce.number().int().min(1).default(1) });
const who = (req: Request) => ({ id: currentUser(req).id, schoolId: currentSchoolId(req) });

export async function overview(req: Request, res: Response): Promise<void> {
  const { schoolId } = who(req);
  const [report, usage, subscription, pending] = await Promise.all([
    schoolReport(schoolId), admin.usageStatistics(schoolId), currentSubscription(schoolId), admin.listUsers(schoolId, { status: 'PENDING', page: 1 }),
  ]);
  res.json({ report, usage, subscription, pendingUsers: pending.total });
}
export async function usage(req: Request, res: Response): Promise<void> {
  const { days } = query(req, z.object({ days: z.coerce.number().int().min(7).max(90).default(14) }));
  res.json(await admin.usageStatistics(who(req).schoolId, days));
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  res.json(await admin.listUsers(who(req).schoolId, query(req, schemas.listUsersSchema)));
}
export async function createUser(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.status(201).json(await admin.createUser(id, schoolId, body(req, schemas.createUserSchema)));
}
export async function updateUser(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ user: await admin.updateUser(id, schoolId, idParam(req), body(req, schemas.userChangesSchema)) });
}
export async function setStatus(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ user: await admin.setUserStatus(id, schoolId, idParam(req), body(req, schemas.userStatusSchema).status) });
}
export async function setRole(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ user: await admin.setUserRole(id, schoolId, idParam(req), body(req, schemas.userRoleSchema).role) });
}
export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ temporaryPassword: await admin.resetPassword(id, schoolId, idParam(req)) });
}

export async function listLinks(req: Request, res: Response): Promise<void> {
  res.json({ links: await schoolLinks(who(req).schoolId) });
}
export async function createLink(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  const { parentEmail, studentId, relationship } = body(req, schemas.adminLinkSchema);
  await linkByAdmin(id, schoolId, parentEmail, studentId, relationship);
  res.status(201).json({ links: await schoolLinks(schoolId) });
}
export async function removeLink(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  await unlink({ id: idParam(req), schoolId }, id);
  res.sendStatus(204);
}
export async function newLinkCode(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ linkCode: await renewLinkCode(id, schoolId, idParam(req)) });
}

export async function getSchool(req: Request, res: Response): Promise<void> {
  res.json({ school: await admin.getSchool(who(req).schoolId) });
}
export async function updateSchool(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ school: await admin.updateSchool(id, schoolId, body(req, schemas.schoolSchema)) });
}
export async function newJoinCode(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = who(req);
  res.json({ school: await admin.renewJoinCode(id, schoolId) });
}
export async function auditTrail(req: Request, res: Response): Promise<void> {
  res.json(await admin.auditTrail(who(req).schoolId, query(req, pageSchema).page));
}

// ───────────── EduAI platform staff ─────────────
export async function listSchools(req: Request, res: Response): Promise<void> {
  res.json({ schools: await admin.listSchools(query(req, schemas.searchSchema).search) });
}
export async function resetAsOperator(req: Request, res: Response): Promise<void> {
  res.json({ temporaryPassword: await admin.resetPasswordAsOperator(currentUser(req).id, body(req, schemas.operatorResetSchema).email) });
}
export async function setSchoolStatus(req: Request, res: Response): Promise<void> {
  res.json({ school: await admin.setSchoolStatus(currentUser(req), idParam(req), body(req, schemas.schoolStatusSchema).status) });
}
