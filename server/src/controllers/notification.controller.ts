import type { Request, Response } from 'express';
import { currentUser } from '../middleware/auth.js';
import { idParam } from '../middleware/validate.js';
import { inbox, markAllRead, markRead } from '../services/notification/notification.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await inbox(currentUser(req).id));
}
export async function read(req: Request, res: Response): Promise<void> {
  await markRead(currentUser(req).id, idParam(req));
  res.sendStatus(204);
}
export async function readAll(req: Request, res: Response): Promise<void> {
  await markAllRead(currentUser(req).id);
  res.sendStatus(204);
}
