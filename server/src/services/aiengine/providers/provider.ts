import type { Language } from '../../../generated/prisma/client.js';
import type { QuestionType } from '../../../persistence/stored-lists.js';

export interface DraftQuestion {
  type: Exclude<QuestionType, 'WRITTEN' | 'SHORT_ANSWER'>;
  text: string;
  options: string[];
  answerKey: string;
  explanation: string;
}
export interface LessonPlanContent {
  objectives: string[];
  resources: string[];
  stages: { name: string; minutes: number; teacher: string; students: string }[];
  assessment: string;
  homework: string;
}
export interface TutorTurn {
  sender: 'STUDENT' | 'TUTOR';
  content: string;
}

/** Generation of text. DEMO is the local demonstration provider and is labelled as such wherever its output appears. */
export interface AIProvider {
  readonly name: 'DEMO' | 'ANTHROPIC';
  answer(input: { question: string; history: TutorTurn[]; language: Language; form: number }): Promise<string>;
  quiz(input: { topic: string; subject: string; form: number; count: number; language: Language }): Promise<DraftQuestion[]>;
  lessonPlan(input: { topic: string; subject: string; form: number; minutes: number; language: Language }): Promise<LessonPlanContent>;
}
