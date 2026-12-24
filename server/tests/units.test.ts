import { afterEach, describe, expect, it, vi } from 'vitest';
import { topicMastery } from '../src/persistence/performance.repository.js';
import { generateQuiz } from '../src/services/aiengine/generation.service.js';
import { aiProvider } from '../src/services/aiengine/providers/index.js';
import { buildPathway } from '../src/services/aiengine/pathway.js';
import { findTopic, knowledge } from '../src/services/aiengine/knowledge/index.js';
import { DemoProvider } from '../src/services/aiengine/providers/demo.provider.js';
import { solveEquation } from '../src/services/aiengine/providers/equation-solver.js';
import { checkAnswer } from '../src/services/learning/grading.js';
import { toCsv } from '../src/utils/csv.js';
import { questionSchema } from '../src/validators/course.validators.js';

describe('knowledge bank', () => {
  it.each(knowledge.map((topic) => [topic.id, topic] as const))('%s has valid questions in both languages', (_id, topic) => {
    const questions = [...topic.questions, ...(topic.generate ? Array.from({ length: 40 }, (_, i) => topic.generate!(i)) : [])];
    expect(topic.questions.length).toBeGreaterThanOrEqual(3);
    for (const question of questions) {
      for (const words of [question.en, question.sw]) {
        const parsed = questionSchema.safeParse({ type: question.type, answerKey: question.answerKey, topic: topic.en.name, ...words });
        expect(parsed.success, words.text).toBe(true);
        expect(new Set(words.options).size).toBe(words.options?.length ?? 0);
      }
      expect(question.en.options?.length).toBe(question.sw.options?.length);
    }
  });

  it('finds a topic by whole words in either language', () => {
    expect(findTopic('Explain photosynthesis please')?.id).toBe('photosynthesis');
    expect(findTopic('usanisinuru ni nini?')?.id).toBe('photosynthesis');
    expect(findTopic('my phone is broken')).toBeNull();
  });
});

describe('equation solver', () => {
  it.each([
    ['Solve 3x - 7 = 11', 'x = 6'], ['2x + 3 = 5x - 9', 'x = 4'], ['what is x if x/1', null], ['x^2 - 5x + 6 = 0', 'x = 2'], ['x² = 49', 'x = -7'],
    ['how do I solve 2x² + 3x - 2 = 0?', 'x = 0.5'], ['x^2 + 4 = 0', 'no real solution'], ['2x + 1 = 2x + 5', 'no solution'], ['4 - x = 1', 'x = 3'], ['-2x = 8', 'x = -4'], ['0.5x = 2.', 'x = 4'],
  ])('%s', (question, expected) => {
    const answer = solveEquation(question, 'EN');
    if (expected === null) expect(answer).toBeNull();
    else expect(answer).toContain(expected);
  });
  it('explains in Kiswahili', () => expect(solveEquation('3x = 9', 'SW')).toContain('Gawanya'));
});

describe('grading', () => {
  it.each([
    ['NUMERIC', '40000', 'TZS 40,000', true], ['NUMERIC', '2.5', '2,5', true], ['NUMERIC', '0.75', '0,75', true], ['NUMERIC', '2.5', '25', false], ['NUMERIC', '1234567.5', '1,234,567.5', true], ['NUMERIC', '1.2', '1,2,3', false], ['NUMERIC', '0.5', '0.50', true], ['NUMERIC', '5', '', false], ['NUMERIC', '5', 'five', false],
    ['SHORT_ANSWER', 'nucleus|kiini', ' Kiini. ', true], ['SHORT_ANSWER', 'nucleus', '', false], ['TRUE_FALSE', 'true', 'false', false], ['WRITTEN', '', 'text', null],
  ] as const)('%s %s against %s', (type, answerKey, response, expected) => expect(checkAnswer({ type, answerKey }, response)).toBe(expected));
});

describe('demonstration drafts', () => {
  it.each([30, 40, 80, 160])('stages of a %i-minute lesson add up', async (minutes) => {
    const plan = await new DemoProvider().lessonPlan({ topic: 'Density', subject: 'Physics', form: 2, minutes, language: 'SW' });
    expect(plan.stages.reduce((sum, stage) => sum + stage.minutes, 0)).toBe(minutes);
    expect(plan.stages.every((stage) => stage.minutes > 0)).toBe(true);
  });
  it('gives as many different questions as requested when the topic has numbers', async () => {
    const quiz = await new DemoProvider().quiz({ topic: 'Density', subject: 'Physics', form: 2, count: 12, language: 'EN' });
    expect(new Set(quiz.map((q) => q.text)).size).toBe(12);
  });
});

it('protects spreadsheets from formulas in names', () => {
  expect(toCsv([['=HYPERLINK("x")', 'a,b', 3, null]])).toBe('\uFEFF"\'=HYPERLINK(""x"")","a,b",3,\r\n');
});

describe('study plan', () => {
  const history = (changes: object) => ({ title: 'Mathematics', topics: [{ topic: 'Algebra', mastery: 80, answers: 5 }], trend: 2, missed: [], ...changes }) as never;
  const plan = (changes: object) => buildPathway({ history: history(changes), language: 'EN', firstName: 'Gift', materials: [], openWork: [], interest: null } as never).content;
  it('praises steady work, but not missed work or falling results', () => {
    expect(plan({})).toContain('Well done, Gift');
    expect(plan({ missed: [{ id: '1', title: 'Quiz', dueDate: new Date() }] })).not.toContain('Well done');
    expect(plan({ trend: -20 })).not.toContain('Well done');
  });
});

describe('topics', () => {
  it('counts one topic written in two ways once', () => {
    const answer = (topic: string, marksAwarded: number) => ({ marksAwarded, question: { topic, marks: 1 } });
    expect(topicMastery(['Algebra'], [{ submittedAt: new Date(), answers: [answer('algebra ', 1), answer('Algebra', 0)] }])).toEqual([{ topic: 'Algebra', answered: 2, mastery: 50 }]);
  });
});

describe('quiz drafts from a live model', () => {
  const good = { type: 'NUMERIC' as const, text: '2 + 2', options: [], answerKey: '4', explanation: '' };
  const request = { topic: 'Adding', subject: 'Mathematics', form: 1, language: 'EN' as const, count: 2 };
  afterEach(() => vi.restoreAllMocks());

  it('leaves out questions that could not be graded', async () => {
    vi.spyOn(aiProvider(), 'quiz').mockResolvedValue([good, { ...good, type: 'MULTIPLE_CHOICE', options: ['1', '2'], answerKey: '7' }]);
    expect((await generateQuiz(request)).questions.map((q) => q.answerKey)).toEqual(['4']);
  });
  it('says the service is unavailable when nothing usable came back', async () => {
    vi.spyOn(aiProvider(), 'quiz').mockResolvedValue([{ ...good, answerKey: 'four' }]);
    await expect(generateQuiz(request)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
  });
});
