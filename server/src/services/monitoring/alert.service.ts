import type { Prisma } from '../../generated/prisma/client.js';
import { checkAssignment } from '../../persistence/access.repository.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';
import { sendSMS } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';
import { assertMayView } from './report.service.js';

const detail = {
  course: { select: { id: true, title: true } },
  student: { select: { id: true, regNo: true, fullName: true, _count: { select: { parentLinks: true } } } },
} satisfies Prisma.AlertInclude;
type AlertDetail = Prisma.AlertGetPayload<{ include: typeof detail }>;

const present = ({ student: { id, fullName, ...student }, decision, reason, reviewedAt, reviewedById: _reviewer, ...alert }: AlertDetail) => ({
  ...alert, student: { userId: id, ...student, user: { fullName } }, reviews: decision ? [{ decision, reason, createdAt: reviewedAt }] : [],
});

export async function listAlerts(teacherId: string, which: 'PENDING' | 'DECIDED') {
  const alerts = await prisma.alert.findMany({ where: { course: { teacherId }, status: which === 'PENDING' ? 'PENDING' : { not: 'PENDING' } }, orderBy: { updatedAt: 'desc' }, take: 100, include: detail });
  return alerts.map(present);
}

/** Sequence messages 34 to 36: approveAlert, sendAlert, SMS / push alert. Nothing reaches a parent without this step. */
export async function reviewAlert(user: AuthUser, id: string, input: { decision: 'APPROVED' | 'REJECTED'; reason?: string; message?: string; messageSw?: string }) {
  const alert = await prisma.alert.findFirst({ where: { id, course: { schoolId: user.schoolId! } } });
  if (!alert) throw notFound('The alert');
  if (!(await checkAssignment(user.id, alert.courseId))) throw forbidden('COURSE_NOT_ASSIGNED', 'This course is assigned to another teacher.');
  const approved = input.decision === 'APPROVED';
  const review = { decision: input.decision, reason: input.reason, reviewedById: user.id, reviewedAt: new Date() };
  const reviewed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.alert.updateMany({
      where: { id, status: 'PENDING' }, data: { ...review, ...(approved ? { status: 'SENT', sentAt: review.reviewedAt, message: input.message, messageSw: input.messageSw } : { status: 'REJECTED' }) },
    });
    if (!count) throw conflict('INVALID_TRANSITION', 'This alert has already been reviewed.');
    await audit({ schoolId: user.schoolId, actorId: user.id, action: approved ? 'ALERT_APPROVED' : 'ALERT_REJECTED', entityType: 'Alert', entityId: id }, tx);
    return tx.alert.findUniqueOrThrow({ where: { id }, include: detail });
  });
  if (approved) await sendAlert(reviewed);
  return present(reviewed);
}

async function sendAlert(alert: AlertDetail): Promise<void> {
  const parents = await prisma.parentStudentLink.findMany({ where: { studentId: alert.studentId }, select: { parentId: true } });
  await sendSMS({
    userIds: parents.map((p) => p.parentId), type: 'ACADEMIC_ALERT', link: `/app/children/${alert.studentId}`,
    content: templates.academicAlert(alert.student.fullName, alert.message, alert.messageSw),
  });
}

/** Families see alerts that were sent, without the evidence behind them. */
export async function sentAlerts(user: AuthUser, studentId: string) {
  await assertMayView(user, studentId);
  return prisma.alert.findMany({
    where: { studentId, status: 'SENT', ...(user.role === 'TEACHER' ? { course: { teacherId: user.id } } : {}) }, orderBy: { sentAt: 'desc' },
    select: { id: true, type: true, message: true, messageSw: true, sentAt: true, course: { select: { title: true } } },
  });
}
