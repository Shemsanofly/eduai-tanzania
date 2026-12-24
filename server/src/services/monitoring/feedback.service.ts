import { checkAssignment, isEnrolled } from '../../persistence/access.repository.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { forbidden } from '../../utils/errors.js';
import { sendPush, sendSMS } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';

export async function sendFeedback(user: AuthUser, input: { studentId: string; courseId: string; body: string }) {
  if (!(await checkAssignment(user.id, input.courseId))) throw forbidden('COURSE_NOT_ASSIGNED', 'This course is assigned to another teacher.');
  if (!(await isEnrolled(input.studentId, input.courseId))) throw forbidden('NOT_YOUR_STUDENT', 'This student is not in your course.');
  const feedback = await prisma.feedback.create({
    data: { ...input, teacherId: user.id }, include: { course: { select: { title: true } }, student: { select: { user: { select: { fullName: true } }, parentLinks: { select: { parentId: true } } } } },
  });
  const content = templates.feedback(feedback.student.user.fullName, user.fullName, feedback.course.title);
  await sendPush({ userIds: [input.studentId], type: 'TEACHER_FEEDBACK', link: '/app/progress', content });
  await sendSMS({ userIds: feedback.student.parentLinks.map((l) => l.parentId), type: 'TEACHER_FEEDBACK', link: `/app/children/${input.studentId}`, content });
  return { id: feedback.id, body: feedback.body, createdAt: feedback.createdAt };
}

export function feedbackFor(studentId: string) {
  return prisma.feedback.findMany({
    where: { studentId }, orderBy: { createdAt: 'desc' }, take: 30,
    select: { id: true, body: true, createdAt: true, course: { select: { title: true } }, teacher: { select: { user: { select: { fullName: true } } } } },
  });
}
