import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { Language } from '../../../generated/prisma/client.js';
import { AppError } from '../../../utils/errors.js';
import type { AIProvider, DraftQuestion, LessonPlanContent, TutorTurn } from './provider.js';

const languageName = (language: Language) => (language === 'SW' ? 'Kiswahili' : 'English');

const TUTOR = `You are the EduAI Tanzania tutor for secondary-school students aged about 13 to 19.
Help the student understand, do not do their work for them. Explain step by step in short, simple sentences, use an example from life in Tanzania, and end with one question that makes the student think.
When a student only wants the answer to homework, ask what they have tried and give the next step instead.
Stay with school subjects. If asked about something unsafe or private, or if the student seems to be in trouble, kindly tell them to speak to a teacher, parent or another adult they trust.
If you are not sure of a fact, say so.`;

const quizSchema = z.object({
  questions: z.array(z.object({
    type: z.enum(['MULTIPLE_CHOICE', 'TRUE_FALSE', 'NUMERIC']),
    text: z.string(),
    options: z.array(z.string()).describe('Exactly four options for MULTIPLE_CHOICE, otherwise empty'),
    answerKey: z.string().describe('MULTIPLE_CHOICE: zero-based index of the right option. TRUE_FALSE: "true" or "false". NUMERIC: the number only'),
    explanation: z.string(),
  })),
});
const lessonPlanSchema = z.object({
  objectives: z.array(z.string()),
  resources: z.array(z.string()),
  stages: z.array(z.object({ name: z.string(), minutes: z.number(), teacher: z.string(), students: z.string() })),
  assessment: z.string(),
  homework: z.string(),
});

const unavailable = () => new AppError(503, 'AI_UNAVAILABLE', 'The AI service did not answer. Try again in a moment.');

/** The live provider. Used only when ANTHROPIC_API_KEY and AI_MODEL are both set. */
export class AnthropicProvider implements AIProvider {
  readonly name = 'ANTHROPIC';
  private readonly client: Anthropic;

  constructor(apiKey: string, private readonly model: string) {
    this.client = new Anthropic({ apiKey, timeout: 90_000, maxRetries: 1 });
  }

  /** Student names, schools and results are never part of a prompt. */
  async answer({ question, history, language, form }: { question: string; history: TutorTurn[]; language: Language; form: number }): Promise<string> {
    const messages: Anthropic.MessageParam[] = history.map((turn) => ({ role: turn.sender === 'STUDENT' ? 'user' : 'assistant', content: turn.content }));
    messages.push({ role: 'user', content: question });
    const response = await this.call(() => this.client.messages.create({
      model: this.model, max_tokens: 16_000, messages,
      system: `${TUTOR}\nThe student is in Form ${form}. Answer in ${languageName(language)}.`,
    }));
    if (response.stop_reason === 'refusal') {
      return language === 'SW' ? 'Siwezi kusaidia na swali hili. Tafadhali muulize mwalimu wako.' : 'I cannot help with this question. Please ask your teacher.';
    }
    const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n').trim();
    if (!text) throw unavailable();
    return text;
  }

  async quiz({ topic, subject, form, count, language }: { topic: string; subject: string; form: number; count: number; language: Language }): Promise<DraftQuestion[]> {
    const { questions } = await this.structured(quizSchema,
      `Write ${count} quiz questions on "${topic}" for Form ${form} ${subject} in Tanzania, following the national syllabus. Mix the question types. Write in ${languageName(language)}. Check every answer before you give it.`);
    return questions;
  }

  async lessonPlan({ topic, subject, form, minutes, language }: { topic: string; subject: string; form: number; minutes: number; language: Language }): Promise<LessonPlanContent> {
    return this.structured(lessonPlanSchema,
      `Write a ${minutes}-minute lesson plan on "${topic}" for Form ${form} ${subject} in Tanzania. Use the five stages Introduction, New knowledge, Application, Reflection and Consolidation. The minutes must add up to ${minutes}. Assume a large class with a board and few materials. Write in ${languageName(language)}.`);
  }

  private async structured<T extends z.ZodType>(schema: T, prompt: string): Promise<z.infer<T>> {
    const response = await this.call(() => this.client.messages.parse({
      model: this.model, max_tokens: 16_000, messages: [{ role: 'user', content: prompt }], output_config: { format: zodOutputFormat(schema) },
    }));
    if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw unavailable();
    return response.parsed_output as z.infer<T>;
  }

  /** Keeps provider details in the server log. The key is never logged. */
  private async call<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) console.error('[ai] ANTHROPIC_API_KEY was refused.');
      else if (error instanceof Anthropic.NotFoundError) console.error(`[ai] AI_MODEL "${this.model}" was not found.`);
      else if (error instanceof Anthropic.APIError) console.error(`[ai] API error ${error.status}: ${error.message}`);
      else console.error('[ai] The reply could not be used.', error);
      throw unavailable();
    }
  }
}
