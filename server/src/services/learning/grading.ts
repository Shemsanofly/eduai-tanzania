import type { QuestionType } from '../../generated/prisma/client.js';

const plain = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');

/** Accepts "25", " 25.0 ", "1,200" and "TZS 40000". */
function toNumber(value: string): number {
  const cleaned = value.replace(/^\s*(tzs|tsh|sh)\.?\s*/i, '').replace(/,(?=\d{3}(\D|$))/g, '').trim();
  return cleaned === '' ? Number.NaN : Number(cleaned);
}

/** Question.check(answer). Null means a teacher has to read it. */
export function checkAnswer(question: { type: QuestionType; answerKey: string }, response: string): boolean | null {
  switch (question.type) {
    case 'WRITTEN':
      return null;
    case 'NUMERIC': {
      const [given, expected] = [toNumber(response), Number(question.answerKey)];
      return Number.isFinite(given) && Math.abs(given - expected) <= Math.max(1e-6, Math.abs(expected) * 1e-4);
    }
    case 'SHORT_ANSWER':
      return plain(response) !== '' && question.answerKey.split('|').some((accepted) => plain(accepted) === plain(response));
    case 'MULTIPLE_CHOICE':
    case 'TRUE_FALSE':
      return response.trim() === question.answerKey;
  }
}

export const percentage = (awarded: number, total: number) => (total ? Math.round((awarded / total) * 1000) / 10 : 0);
