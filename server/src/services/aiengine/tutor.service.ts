import { randomUUID } from 'node:crypto';
import type { Language, Message } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { notFound } from '../../utils/errors.js';
import { aiProvider } from './providers/index.js';

/** Enough for a follow-up question without sending the whole history. */
const HISTORY_TURNS = 12;

const ofConversation = (studentId: string, conversationId: string) => ({ kind: 'TUTOR', studentId, conversationId }) as const;
/** A conversation is called after its first question. */
const titleOf = (firstQuestion: string) => firstQuestion.slice(0, 80);
const present = ({ id, conversationId, senderId, body, aiProvider: provider, createdAt }: Message) =>
  ({ id, conversationId, sender: senderId ? ('STUDENT' as const) : ('TUTOR' as const), content: body, provider, createdAt });

/** ChatTutor.ask(question). */
export async function ask(studentId: string, input: { question: string; language: Language; conversationId?: string }) {
  const student = await prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { form: true } });
  const earlier = input.conversationId
    ? await prisma.message.findMany({ where: ofConversation(studentId, input.conversationId), orderBy: { createdAt: 'desc' }, take: HISTORY_TURNS })
    : [];
  if (input.conversationId && !earlier.length) throw notFound('The conversation');

  const provider = aiProvider();
  const history = earlier.reverse().map(present).map(({ sender, content }) => ({ sender, content }));
  // Answer first: when the provider fails, no half conversation is left behind.
  const answer = await provider.answer({ question: input.question, history, language: input.language, form: student.form! });

  const questionId = randomUUID();
  const conversationId = input.conversationId ?? questionId;
  const base = { ...ofConversation(studentId, conversationId), language: input.language };
  const askedAt = new Date();
  const [, reply] = await prisma.$transaction([
    prisma.message.create({ data: { ...base, id: questionId, senderId: studentId, body: input.question, createdAt: askedAt } }),
    prisma.message.create({ data: { ...base, body: answer, aiProvider: provider.name, createdAt: new Date(askedAt.getTime() + 1) } }),
  ]);
  return { conversation: { id: conversationId }, reply: present(reply) };
}

/** Newest first, by the last message in each. */
export async function listConversations(studentId: string) {
  const latest = await prisma.message.findMany({
    where: { kind: 'TUTOR', studentId }, distinct: ['conversationId'], orderBy: { createdAt: 'desc' }, take: 50,
    select: { conversationId: true, createdAt: true, language: true, conversation: { select: { body: true, createdAt: true } } },
  });
  return latest.map(({ conversationId, createdAt, language, conversation }) => ({
    id: conversationId, title: titleOf(conversation.body), language, createdAt: conversation.createdAt, updatedAt: createdAt,
  }));
}

export async function getConversation(studentId: string, id: string) {
  const messages = await prisma.message.findMany({ where: ofConversation(studentId, id), orderBy: { createdAt: 'asc' } });
  const [first, last] = [messages[0], messages.at(-1)];
  if (!first || !last) throw notFound('The conversation');
  return { id, title: titleOf(first.body), language: last.language, createdAt: first.createdAt, updatedAt: last.createdAt, messages: messages.map(present) };
}

export async function deleteConversation(studentId: string, id: string): Promise<void> {
  const { count } = await prisma.message.deleteMany({ where: ofConversation(studentId, id) });
  if (!count) throw notFound('The conversation');
}

export const tutorStatus = () => ({ provider: aiProvider().name, live: aiProvider().name !== 'DEMO' });
