import { prisma } from '../../persistence/prisma.js';
import { notFound } from '../../utils/errors.js';
import { smsProvider } from './sms.js';
import type { Bilingual } from './templates.js';

interface Push {
  userIds: string[];
  type: string;
  content: Bilingual;
  link?: string;
}

/** NotificationService.sendPush: the in-app inbox. */
export async function sendPush({ userIds, type, content, link }: Push): Promise<void> {
  await prisma.notification.createMany({ data: [...new Set(userIds)].map((userId) => ({ userId, type, link, ...content })) });
}

/** NotificationService.sendSMS: inbox plus an SMS to those with a phone number, in their own language. */
export async function sendSMS({ userIds, type, content, link }: Push): Promise<void> {
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, phone: true, language: true } });
  const sms = smsProvider();
  for (const user of users) {
    const smsStatus = user.phone
      ? await sms.send(user.phone, user.language === 'SW' ? content.bodySw : content.bodyEn).catch(() => 'FAILED' as const)
      : 'NOT_REQUESTED';
    await prisma.notification.create({ data: { userId: user.id, type, link, ...content, smsStatus, smsTo: user.phone } });
  }
}

export async function inbox(userId: string, limit = 50) {
  const [notifications, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: limit }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { notifications: notifications.map(({ userId: _owner, ...rest }) => rest), unread };
}

export async function markRead(userId: string, id: string): Promise<void> {
  const { count } = await prisma.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
  if (!count) throw notFound('The notification');
}

export async function markAllRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
