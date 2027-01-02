import { randomUUID } from 'node:crypto';
import type { Message, Prisma } from '../../generated/prisma/client.js';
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

interface Pair {
  parentId: string;
  teacherId: string;
  studentId: string;
}

/** Sequence messages 42 to 45: sendMessage, saveMessage, notifyTeacher, newMessageAlert. Works in both directions. */
export async function startThread(user: AuthUser, { parentId, teacherId, studentId }: Pair, body: string) {
  await assertPair(parentId, teacherId, studentId, user.role === 'PARENT' ? 'PARENT' : 'TEACHER');
  const pair = { parentId, teacherId, studentId };
  const message = await prisma.$transaction(async (tx) => {
    // Both sides may write first at the same moment. The second waits here, and then joins the conversation of the first.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`thread:${parentId}:${teacherId}:${studentId}`}))`;
    const earlier = await tx.message.findFirst({ where: { kind: 'PARENT_TEACHER', ...pair }, select: { conversationId: true } });
    const id = randomUUID();
    return tx.message.create({ data: { id, conversationId: earlier?.conversationId ?? id, kind: 'PARENT_TEACHER', ...pair, senderId: user.id, body } });
  });
  const thread = { id: message.conversationId, ...pair };
  await notifyReceiver(user, thread);
  return { thread, message: present(message) };
}

export async function reply(user: AuthUser, threadId: string, body: string) {
  const { parentId, teacherId, studentId } = await ownThread(user, threadId);
  // The right to write ends with the link or the course, even in an old conversation.
  await assertPair(parentId, teacherId, studentId, user.role === 'PARENT' ? 'PARENT' : 'TEACHER');
  const pair = { parentId, teacherId, studentId };
  const message = await prisma.message.create({ data: { conversationId: threadId, kind: 'PARENT_TEACHER', ...pair, senderId: user.id, body } });
  await notifyReceiver(user, { id: threadId, ...pair });
  return present(message);
}

const present = ({ id, conversationId, senderId, body, readAt, createdAt }: Message) => ({ id, threadId: conversationId, senderId, body, readAt, createdAt });

async function notifyReceiver(user: AuthUser, thread: Pair & { id: string }): Promise<void> {
  const student = await prisma.user.findUniqueOrThrow({ where: { id: thread.studentId }, select: { fullName: true } });
  const receiver = user.id === thread.parentId ? thread.teacherId : thread.parentId;
  await sendPush({ userIds: [receiver], type: 'NEW_MESSAGE', link: `/app/messages/${thread.id}`, content: templates.newMessage(user.fullName, student.fullName) });
}

/** Conversations between a parent and a teacher, never the AI tutor's or a teacher's feedback. */
const mine = (user: AuthUser) => ({ kind: 'PARENT_TEACHER', ...(user.role === 'PARENT' ? { parentId: user.id } : { teacherId: user.id }) }) satisfies Prisma.MessageWhereInput;
const people = { parent: { select: { fullName: true } }, teacher: { select: { fullName: true } }, student: { select: { fullName: true } } } satisfies Prisma.MessageInclude;
const unreadBy = (user: AuthUser) => ({ readAt: null, senderId: { not: user.id } }) satisfies Prisma.MessageWhereInput;

async function ownThread(user: AuthUser, id: string) {
  const first = await prisma.message.findFirst({ where: { id, conversationId: id, ...mine(user) }, include: people });
  if (!first) throw notFound('The conversation');
  // The database requires both for this kind of message.
  return { studentId: first.studentId, parentId: first.parentId!, teacherId: first.teacherId!, student: first.student.fullName, with: (user.role === 'PARENT' ? first.teacher : first.parent)!.fullName };
}

export async function listThreads(user: AuthUser) {
  const [latest, unread] = await Promise.all([
    prisma.message.findMany({ where: mine(user), distinct: ['conversationId'], orderBy: { createdAt: 'desc' }, include: people }),
    prisma.message.groupBy({ by: ['conversationId'], where: { ...mine(user), ...unreadBy(user) }, _count: true }),
  ]);
  const waiting = new Map(unread.map((u) => [u.conversationId, u._count]));
  return latest.map((m) => ({
    id: m.conversationId, studentId: m.studentId, student: m.student.fullName, with: (user.role === 'PARENT' ? m.teacher : m.parent)!.fullName,
    lastMessage: m.body, updatedAt: m.createdAt, unread: waiting.get(m.conversationId) ?? 0,
  }));
}

export async function readThread(user: AuthUser, id: string) {
  const thread = await ownThread(user, id);
  await prisma.message.updateMany({ where: { conversationId: id, ...unreadBy(user) }, data: { readAt: new Date() } });
  const messages = await prisma.message.findMany({ where: { conversationId: id }, orderBy: { createdAt: 'asc' }, take: 500 });
  return {
    id, studentId: thread.studentId, student: thread.student, with: thread.with,
    messages: messages.map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, mine: m.senderId === user.id })),
  };
}

/** Who this person may write to. */
export async function contacts(user: AuthUser) {
  const links = await prisma.parentStudentLink.findMany({
    where: user.role === 'PARENT' ? { parentId: user.id } : { student: { enrollments: { some: { course: { teacherId: user.id } } } } },
    orderBy: [{ student: { fullName: 'asc' } }, { parent: { fullName: 'asc' } }],
    select: {
      relationship: true, parent: { select: { id: true, fullName: true } },
      student: { select: { id: true, fullName: true, enrollments: { orderBy: { course: { title: 'asc' } }, select: { course: { select: { title: true, teacher: { select: { id: true, fullName: true } } } } } } } },
    },
  });
  if (user.role === 'PARENT') {
    return links.flatMap(({ student }) => student.enrollments.map(({ course }) => ({
      studentId: student.id, student: student.fullName, personId: course.teacher.id, person: course.teacher.fullName, about: course.title,
    })));
  }
  return links.map(({ student, parent, relationship }) => ({ studentId: student.id, student: student.fullName, personId: parent.id, person: parent.fullName, about: relationship }));
}
