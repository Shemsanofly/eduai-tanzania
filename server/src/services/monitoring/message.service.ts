import type { Prisma } from '../../generated/prisma/client.js';
import { teachesStudent, verifyLink } from '../../persistence/access.repository.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { forbidden, notFound } from '../../utils/errors.js';
import { sendPush } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';

/** Both sides must have a right to talk about this student: a link for the parent, a course for the teacher. */
async function assertPair(parentId: string, teacherId: string, studentId: string, asking: 'PARENT' | 'TEACHER'): Promise<void> {
  const [linked, teaches] = await Promise.all([verifyLink(parentId, studentId), teachesStudent(teacherId, studentId)]);
  if (linked && teaches) return;
  throw asking === 'PARENT' && !linked
    ? forbidden('NOT_LINKED', 'You can only write about students linked to your account.')
    : forbidden('NOT_YOUR_STUDENT', 'This teacher does not teach this student, or the parent is not linked.');
}

/** Sequence messages 42 to 45: sendMessage, saveMessage, notifyTeacher, newMessageAlert. Works in both directions. */
export async function startThread(user: AuthUser, pair: { parentId: string; teacherId: string; studentId: string }, body: string) {
  await assertPair(pair.parentId, pair.teacherId, pair.studentId, user.role === 'PARENT' ? 'PARENT' : 'TEACHER');
  const thread = await prisma.messageThread.upsert({ where: { parentId_teacherId_studentId: pair }, create: pair, update: {} });
  const message = await saveMessage(user, thread, body);
  return { thread, message };
}

export async function reply(user: AuthUser, threadId: string, body: string) {
  const thread = await ownThread(user, threadId);
  // The right to write ends with the link or the course, even in an old conversation.
  await assertPair(thread.parentId, thread.teacherId, thread.studentId, user.role === 'PARENT' ? 'PARENT' : 'TEACHER');
  return saveMessage(user, thread, body);
}

async function saveMessage(user: AuthUser, thread: { id: string; parentId: string; teacherId: string; studentId: string }, body: string) {
  const [message, student] = await prisma.$transaction([
    prisma.message.create({ data: { threadId: thread.id, senderId: user.id, body } }),
    prisma.user.findUniqueOrThrow({ where: { id: thread.studentId }, select: { fullName: true } }),
    prisma.messageThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } }),
  ]);
  const receiver = user.id === thread.parentId ? thread.teacherId : thread.parentId;
  await sendPush({ userIds: [receiver], type: 'NEW_MESSAGE', link: `/app/messages/${thread.id}`, content: templates.newMessage(user.fullName, student.fullName) });
  return message;
}

const mine = (user: AuthUser): Prisma.MessageThreadWhereInput => (user.role === 'PARENT' ? { parentId: user.id } : { teacherId: user.id });
const people = {
  parent: { select: { user: { select: { fullName: true } } } }, teacher: { select: { user: { select: { fullName: true } } } },
  student: { select: { user: { select: { fullName: true } } } },
} satisfies Prisma.MessageThreadInclude;

async function ownThread(user: AuthUser, id: string) {
  const thread = await prisma.messageThread.findFirst({ where: { id, ...mine(user) }, include: people });
  if (!thread) throw notFound('The conversation');
  return thread;
}

export async function listThreads(user: AuthUser) {
  const threads = await prisma.messageThread.findMany({
    where: mine(user), orderBy: { updatedAt: 'desc' },
    include: { ...people, messages: { orderBy: { createdAt: 'desc' }, take: 1 }, _count: { select: { messages: { where: { readAt: null, senderId: { not: user.id } } } } } },
  });
  return threads.map((t) => ({
    id: t.id, studentId: t.studentId, student: t.student.user.fullName, with: (user.role === 'PARENT' ? t.teacher : t.parent).user.fullName,
    lastMessage: t.messages[0]?.body ?? '', updatedAt: t.updatedAt, unread: t._count.messages,
  }));
}

export async function readThread(user: AuthUser, id: string) {
  const thread = await ownThread(user, id);
  await prisma.message.updateMany({ where: { threadId: id, readAt: null, senderId: { not: user.id } }, data: { readAt: new Date() } });
  const messages = await prisma.message.findMany({ where: { threadId: id }, orderBy: { createdAt: 'asc' }, take: 500 });
  return {
    id, studentId: thread.studentId, student: thread.student.user.fullName, with: (user.role === 'PARENT' ? thread.teacher : thread.parent).user.fullName,
    messages: messages.map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, mine: m.senderId === user.id })),
  };
}

/** Who this person may write to. */
export async function contacts(user: AuthUser) {
  const links = await prisma.parentStudentLink.findMany({
    where: user.role === 'PARENT' ? { parentId: user.id } : { student: { enrollments: { some: { course: { teacherId: user.id } } } } },
    include: {
      parent: { include: { user: { select: { fullName: true } } } },
      student: { include: { user: { select: { fullName: true } }, enrollments: { include: { course: { select: { title: true, teacherId: true, teacher: { select: { user: { select: { fullName: true } } } } } } } } } },
    },
  });
  if (user.role === 'PARENT') {
    return links.flatMap(({ student }) => student.enrollments.map(({ course }) => ({
      studentId: student.userId, student: student.user.fullName, personId: course.teacherId, person: course.teacher.user.fullName, about: course.title,
    })));
  }
  return links.map(({ student, parent, relationship }) => ({ studentId: student.userId, student: student.user.fullName, personId: parent.userId, person: parent.user.fullName, about: relationship }));
}
