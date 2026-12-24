import type { Language } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/errors.js';
import { questionSchema } from '../../validators/course.validators.js';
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
  const drafts = await provider.quiz(request);
  // A model can name an option that does not exist. Such a question could never be graded, so it goes no further.
  const questions = drafts.filter((draft) => questionSchema.safeParse({ ...draft, topic: request.topic }).success);
  if (questions.length < drafts.length) console.error(`[ai] ${drafts.length - questions.length} of ${drafts.length} drafted questions were not usable.`);
  if (!questions.length) throw new AppError(503, 'AI_UNAVAILABLE', 'The AI service did not give a usable quiz. Try again in a moment.');
  return { questions, provider: provider.name };
}

export async function generateLessonPlan(request: Request & { minutes: number }) {
  const provider = aiProvider();
  return { content: await provider.lessonPlan(request), provider: provider.name };
}
