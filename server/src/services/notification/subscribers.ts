import { prisma } from '../../persistence/prisma.js';
import { subscribe } from '../../utils/events.js';
import { sendPush } from './notification.service.js';
import { templates } from './templates.js';

const studentAndCourse = {
  student: { select: { user: { select: { fullName: true } } } },
  course: { select: { title: true, teacherId: true } },
} as const;

/** Connects domain events to notifications. Called once when the application is created. */
export function registerNotificationSubscribers(): void {
  subscribe('recommendation.reviewRequested', async ({ recommendationId }) => {
    const { student, course } = await prisma.recommendation.findUniqueOrThrow({ where: { id: recommendationId }, include: studentAndCourse });
    await sendPush({ userIds: [course.teacherId], type: 'RECOMMENDATION_REVIEW', link: '/app/reviews', content: templates.recommendationReview(student.user.fullName, course.title) });
  });

  subscribe('recommendation.published', async ({ recommendationId }) => {
    const { studentId, course } = await prisma.recommendation.findUniqueOrThrow({ where: { id: recommendationId }, include: studentAndCourse });
    await sendPush({ userIds: [studentId], type: 'RECOMMENDATION_PUBLISHED', link: '/app/recommendations', content: templates.recommendationPublished(course.title) });
  });

  subscribe('alert.reviewRequested', async ({ alertId }) => {
    const { student, course } = await prisma.alert.findUniqueOrThrow({ where: { id: alertId }, include: studentAndCourse });
    await sendPush({ userIds: [course.teacherId], type: 'ALERT_REVIEW', link: '/app/reviews?tab=alerts', content: templates.alertReview(student.user.fullName, course.title) });
  });

  const attemptDetails = { student: { select: { user: { select: { fullName: true } } } }, assignment: { include: { course: { select: { teacherId: true } } } } } as const;
  subscribe('attempt.awaitingMarking', async ({ attemptId }) => {
    const { student, assignment } = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attemptId }, include: attemptDetails });
    await sendPush({ userIds: [assignment.course.teacherId], type: 'WORK_TO_MARK', link: `/app/assignments/${assignment.id}`, content: templates.awaitingMarking(student.user.fullName, assignment.title) });
  });
  subscribe('attempt.marked', async ({ attemptId }) => {
    const attempt = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attemptId }, include: attemptDetails });
    await sendPush({ userIds: [attempt.studentId], type: 'WORK_MARKED', link: `/app/attempts/${attempt.id}`, content: templates.workMarked(attempt.assignment.title, attempt.score ?? 0) });
  });

  subscribe('account.approved', async ({ userId }) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { school: true } });
    await sendPush({ userIds: [userId], type: 'ACCOUNT_APPROVED', link: '/app', content: templates.accountApproved(user.school?.name ?? 'EduAI Tanzania') });
  });
  subscribe('account.teacherWaiting', async ({ userId, schoolId }) => {
    const [teacher, admins] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.user.findMany({ where: { schoolId, role: 'SCHOOL_ADMIN', status: 'ACTIVE' }, select: { id: true } }),
    ]);
    await sendPush({ userIds: admins.map((a) => a.id), type: 'TEACHER_WAITING', link: '/app/users?status=PENDING', content: templates.teacherWaiting(teacher.fullName) });
  });

  subscribe('parent.linked', async ({ parentId, studentId }) => {
    const parent = await prisma.user.findUniqueOrThrow({ where: { id: parentId } });
    await sendPush({ userIds: [studentId], type: 'PARENT_LINKED', link: '/app/profile', content: templates.parentLinked(parent.fullName) });
  });
}
