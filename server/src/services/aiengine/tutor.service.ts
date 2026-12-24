import type { Language } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { notFound } from '../../utils/errors.js';
import { aiProvider } from './providers/index.js';

/** Enough for a follow-up question without sending the whole history. */
const HISTORY_TURNS = 12;

/** ChatTutor.ask(question). */
export async function ask(studentId: string, input: { question: string; language: Language; conversationId?: string }) {
  const student = await prisma.student.findUniqueOrThrow({ where: { userId: studentId } });
  const existing = input.conversationId
    ? await prisma.chatConversation.findFirst({
        where: { id: input.conversationId, studentId }, include: { messages: { orderBy: { createdAt: 'desc' }, take: HISTORY_TURNS } },
      })
    : null;
  if (input.conversationId && !existing) throw notFound('The conversation');

  const provider = aiProvider();
  const history = (existing?.messages ?? []).reverse().map(({ sender, content }) => ({ sender, content }));
  // Answer first: when the provider fails, no half conversation is left behind.
  const content = await provider.answer({ question: input.question, history, language: input.language, form: student.form });

  const conversation = await prisma.chatConversation.upsert({
    where: { id: existing?.id ?? '00000000-0000-0000-0000-000000000000' },
    create: { studentId, title: input.question.slice(0, 80), language: input.language },
    update: { language: input.language, updatedAt: new Date() },
  });
  const askedAt = new Date();
  await prisma.chatMessage.create({ data: { conversationId: conversation.id, sender: 'STUDENT', content: input.question, createdAt: askedAt } });
  const reply = await prisma.chatMessage.create({
    data: { conversationId: conversation.id, sender: 'TUTOR', content, provider: provider.name, createdAt: new Date(askedAt.getTime() + 1) },
  });
  return { conversation, reply };
}

export const listConversations = (studentId: string) =>
  prisma.chatConversation.findMany({ where: { studentId }, orderBy: { updatedAt: 'desc' }, take: 50 });

export async function getConversation(studentId: string, id: string) {
  const conversation = await prisma.chatConversation.findFirst({ where: { id, studentId }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
  if (!conversation) throw notFound('The conversation');
  return conversation;
}

export async function deleteConversation(studentId: string, id: string): Promise<void> {
  const { count } = await prisma.chatConversation.deleteMany({ where: { id, studentId } });
  if (!count) throw notFound('The conversation');
}

export const tutorStatus = () => ({ provider: aiProvider().name, live: aiProvider().name !== 'DEMO' });
