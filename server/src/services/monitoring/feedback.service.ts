import { randomUUID } from 'node:crypto';
import { checkAssignment, isEnrolled } from '../../persistence/access.repository.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { forbidden } from '../../utils/errors.js';
import { sendPush, sendSMS } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';

export async function sendFeedback(user: AuthUser, input: { studentId: string; courseId: string; body: string }) {
  if (!(await checkAssignment(user.id, input.courseId))) throw forbidden('COURSE_NOT_ASSIGNED', 'This course is assigned to another teacher.');
  if (!(await isEnrolled(input.studentId, input.courseId))) throw forbidden('NOT_YOUR_STUDENT', 'This student is not in your course.');
  const id = randomUUID();
  const feedback = await prisma.message.create({
    data: { id, conversationId: id, kind: 'FEEDBACK', ...input, teacherId: user.id, senderId: user.id },
    include: { course: { select: { title: true } }, student: { select: { fullName: true, parentLinks: { select: { parentId: true } } } } },
  });
  const content = templates.feedback(feedback.student.fullName, user.fullName, feedback.course!.title);
  await sendPush({ userIds: [input.studentId], type: 'TEACHER_FEEDBACK', link: '/app/progress', content });
  await sendSMS({ userIds: feedback.student.parentLinks.map((l) => l.parentId), type: 'TEACHER_FEEDBACK', link: `/app/children/${input.studentId}`, content });
  return { id, body: feedback.body, createdAt: feedback.createdAt };
}

/** What teachers wrote about this student, newest first. With `teacherId`, only in the courses that teacher is assigned to. */
export async function feedbackOn(studentId: string, take: number, teacherId?: string) {
  const feedback = await prisma.message.findMany({
    where: { kind: 'FEEDBACK', studentId, course: { teacherId } }, orderBy: { createdAt: 'desc' }, take,
    select: { id: true, body: true, createdAt: true, course: { select: { title: true } }, teacher: { select: { fullName: true } } },
  });
  return feedback.map(({ course, teacher, ...f }) => ({ ...f, course: course!.title, teacher: teacher!.fullName }));
}

export async function feedbackFor(studentId: string) {
  return (await feedbackOn(studentId, 30)).map(({ course, teacher, ...f }) => ({ ...f, course: { title: course }, teacher: { user: { fullName: teacher } } }));
}
