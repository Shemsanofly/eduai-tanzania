export interface Lesson {
  name: string;
  summary: string;
  steps: string[];
  example: string;
  /** A question back to the student, so the tutor ends with thinking and not with an answer. */
  check: string;
  hint: string;
}
export interface BankText {
  text: string;
  options?: string[];
  explanation: string;
}
export interface BankQuestion {
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'NUMERIC';
  /** Same key in both languages: option index, "true"/"false" or a number. */
  answerKey: string;
  en: BankText;
  sw: BankText;
}
export interface KnowledgeTopic {
  id: string;
  subject: string;
  keywords: string[];
  en: Lesson;
  sw: Lesson;
  questions: BankQuestion[];
  /** Topics with numbers can make as many different questions as a teacher asks for. */
  generate?: (index: number) => BankQuestion;
}

export const choice = (answerKey: number, en: [string, string[], string], sw: [string, string[], string]): BankQuestion => ({
  type: 'MULTIPLE_CHOICE', answerKey: String(answerKey),
  en: { text: en[0], options: en[1], explanation: en[2] }, sw: { text: sw[0], options: sw[1], explanation: sw[2] },
});
export const trueFalse = (answer: boolean, en: [string, string], sw: [string, string]): BankQuestion => ({
  type: 'TRUE_FALSE', answerKey: String(answer), en: { text: en[0], explanation: en[1] }, sw: { text: sw[0], explanation: sw[1] },
});
export const numeric = (answer: number, en: [string, string], sw: [string, string]): BankQuestion => ({
  type: 'NUMERIC', answerKey: String(answer), en: { text: en[0], explanation: en[1] }, sw: { text: sw[0], explanation: sw[1] },
});
