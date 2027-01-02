import type { QuestionType } from '../../persistence/stored-lists.js';

const plain = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');

const THOUSANDS = /^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/;
/** Accepts "25", " 25.0 ", "1,200", "TZS 40000" and a decimal comma: "2,5". */
function toNumber(value: string): number {
  const text = value.replace(/^\s*(tzs|tsh|sh)\.?\s*/i, '').trim();
  const cleaned = THOUSANDS.test(text) ? text.replaceAll(',', '') : text.replace(/^(-?\d+),(\d+)$/, '$1.$2');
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
