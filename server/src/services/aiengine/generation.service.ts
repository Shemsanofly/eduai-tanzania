import type { Language } from '../../generated/prisma/client.js';
import { aiProvider } from './providers/index.js';

interface Request {
  topic: string;
  subject: string;
  form: number;
  language: Language;
}

/** Sequence message 25: generateQuiz(). The result is only a draft: `course` stores it unapproved and unpublished. */
export async function generateQuiz(request: Request & { count: number }) {
  const provider = aiProvider();
  return { questions: await provider.quiz(request), provider: provider.name };
}

export async function generateLessonPlan(request: Request & { minutes: number }) {
  const provider = aiProvider();
  return { content: await provider.lessonPlan(request), provider: provider.name };
}
