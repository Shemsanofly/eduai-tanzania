import type { Language } from '../../../generated/prisma/client.js';
import { AppError } from '../../../utils/errors.js';
import { findTopic, knowledge } from '../knowledge/index.js';
import type { BankQuestion, KnowledgeTopic, Lesson } from '../knowledge/types.js';
import { solveEquation } from './equation-solver.js';
import type { AIProvider, DraftQuestion, LessonPlanContent, TutorTurn } from './provider.js';

const EXAMPLE = /\b(example|mfano|mifano)\b/i;
const HINT = /\b(hint|help me|stuck|kidokezo|nimekwama|nisaidie)\b/i;
const STEPS = /\b(step|steps|how do|how to|slowly|simpler|again|hatua|polepole|tena|vipi)\b/i;
const ANSWER_ONLY = /\b(just (give|tell)( me)? the answer|only the answer|do my homework|nipe jibu tu|fanya kazi yangu)\b/i;
const QUIZ = /\b(quiz me|test me|ask me|question for me|nijaribu|niulize|jaribio)\b/i;

const lessonIn = (topic: KnowledgeTopic, language: Language): Lesson => (language === 'SW' ? topic.sw : topic.en);
const numbered = (items: string[]) => items.map((item, index) => `${index + 1}. ${item}`).join('\n');

/**
 * The local demonstration provider. It needs no network and no key, and it only covers the topics in `knowledge/`.
 * It never claims to be a language model: replies are stored with provider DEMO and labelled in the interface.
 */
export class DemoProvider implements AIProvider {
  readonly name = 'DEMO';

  async answer({ question, history, language }: { question: string; history: TutorTurn[]; language: Language; form: number }): Promise<string> {
    const sw = language === 'SW';
    if (ANSWER_ONLY.test(question)) {
      return sw
        ? 'Nikikupa jibu tu, mtihani utakuuliza tena na hutakuwa nami. Niambie umefika wapi: umeelewa nini kwenye swali, na umejaribu hatua gani?'
        : 'If I only give you the answer, the exam will ask again and I will not be there. Tell me how far you got: what is the question asking, and which step have you tried?';
    }
    const solved = solveEquation(question, language);
    if (solved) return `${sw ? 'Tuifanye hatua kwa hatua.' : 'Let us take it step by step.'}\n\n${solved}`;

    const mentioned = findTopic(question);
    const topic = mentioned ?? this.lastTopic(history);
    if (!topic) return this.unknown(language);
    const lesson = lessonIn(topic, language);
    const text = {
      example: sw ? 'Mfano' : 'Example', steps: sw ? 'Hatua kwa hatua' : 'Step by step', turn: sw ? 'Sasa ni zamu yako' : 'Now your turn', hint: sw ? 'Kidokezo' : 'Hint',
    };
    const turn = `**${text.turn}:** ${lesson.check}`;

    if (QUIZ.test(question)) {
      const item = topic.questions[history.length % topic.questions.length]!;
      const words = sw ? item.sw : item.en;
      const options = words.options?.map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`).join('\n');
      return `**${lesson.name}**\n\n${words.text}${options ? `\n\n${options}` : ''}\n\n${sw ? 'Jibu na ueleze sababu yako.' : 'Answer and tell me your reason.'}`;
    }
    if (EXAMPLE.test(question)) return `**${text.example}: ${lesson.name}**\n\n${lesson.example}\n\n${turn}`;
    if (HINT.test(question) && !mentioned) return `**${text.hint}:** ${lesson.hint}`;
    if (STEPS.test(question)) return `**${lesson.name}: ${text.steps.toLowerCase()}**\n\n${numbered(lesson.steps)}\n\n${turn}`;
    if (!mentioned) {
      return `${sw ? 'Bado tuko kwenye mada ya' : 'We are still on'} **${lesson.name}**. ${sw ? 'Fikiria hili' : 'Think about this'}: ${lesson.hint}\n\n${sw ? 'Unaweza kuniomba mfano, hatua, kidokezo au swali la mazoezi.' : 'You can ask me for an example, the steps, a hint or a practice question.'}`;
    }
    return `**${lesson.name}**\n\n${lesson.summary}\n\n**${text.steps}**\n${numbered(lesson.steps)}\n\n**${text.example}:** ${lesson.example}\n\n${turn}`;
  }

  private lastTopic(history: TutorTurn[]): KnowledgeTopic | null {
    for (const turn of [...history].reverse()) {
      const topic = findTopic(turn.sender === 'TUTOR' ? (turn.content.split('\n')[0] ?? '') : turn.content);
      if (topic) return topic;
    }
    return null;
  }

  private unknown(language: Language): string {
    const names = knowledge.map((topic) => lessonIn(topic, language).name).join(', ');
    return language === 'SW'
      ? `Hii ni hali ya majaribio (demonstration), na ninajua mada chache tu. Siwezi kujibu swali hili kwa uhakika, hivyo sitakisia.\n\nNaweza kukusaidia na: ${names}. Pia naweza kutatua milinganyo kama 3x - 7 = 11.`
      : `This is a demonstration tutor and it only knows a few topics. I cannot answer this one reliably, so I will not guess.\n\nI can help with: ${names}. I can also solve equations such as 3x - 7 = 11.`;
  }

  private topicOrFail(name: string): KnowledgeTopic {
    const topic = findTopic(name);
    if (topic) return topic;
    throw new AppError(422, 'TOPIC_NOT_IN_DEMO', 'The demonstration AI does not cover this topic.', { topics: knowledge.map((t) => t.en.name) });
  }

  async quiz({ topic: name, count, language }: { topic: string; subject: string; form: number; count: number; language: Language }): Promise<DraftQuestion[]> {
    const topic = this.topicOrFail(name);
    // A different start each time, so two drafts on one topic are not identical.
    const offset = Math.floor(Math.random() * 40);
    const pool: BankQuestion[] = topic.questions.map((_, i) => topic.questions[(i + offset) % topic.questions.length]!);
    for (let i = 0; topic.generate && pool.length < count && i < count * 3; i += 1) {
      const made = topic.generate(offset + i);
      if (!pool.some((existing) => existing.en.text === made.en.text)) pool.push(made);
    }
    return pool.slice(0, count).map((item) => {
      const words = language === 'SW' ? item.sw : item.en;
      return { type: item.type, text: words.text, options: words.options ?? [], answerKey: item.answerKey, explanation: words.explanation };
    });
  }

  /** The five stages used in Tanzanian secondary-school lesson plans. */
  async lessonPlan({ topic: name, minutes, language }: { topic: string; subject: string; form: number; minutes: number; language: Language }): Promise<LessonPlanContent> {
    const topic = this.topicOrFail(name);
    const lesson = lessonIn(topic, language);
    const shares = [0.125, 0.375, 0.25, 0.125, 0.125].map((share) => Math.round((share * minutes) / 5) * 5);
    shares[1]! += minutes - shares.reduce((a, b) => a + b, 0);
    const stage = (index: number, stageName: string, teacher: string, students: string) => ({ name: stageName, minutes: shares[index]!, teacher, students });
    const sample = topic.questions.slice(0, 2).map((q) => (language === 'SW' ? q.sw : q.en).text);
    if (language === 'SW') {
      return {
        objectives: [`Kueleza maana ya ${lesson.name.toLowerCase()} kwa maneno yake mwenyewe`, `Kufuata hatua za ${lesson.name.toLowerCase()} kwa usahihi`, 'Kuhusisha mada na mfano wa maisha ya Tanzania'],
        resources: ['Ubao na chaki', 'Kitabu cha kiada', 'Kadi za maswali', 'Vitu halisi kutoka mazingira ya shule'],
        stages: [
          stage(0, 'Utangulizi', `Uliza darasa: ${lesson.check}`, 'Wajadili wawili wawili na kutoa mawazo ya awali.'),
          stage(1, 'Maarifa mapya', `${lesson.summary} Onyesha hatua: ${lesson.steps.join(' ')}`, 'Waandike muhtasari na kuuliza maswali.'),
          stage(2, 'Matumizi', `Tumia mfano huu: ${lesson.example}`, 'Wafanye kazi katika vikundi vya watu wanne na kuwasilisha.'),
          stage(3, 'Tafakari', 'Waombe wanafunzi waeleze kipi kilikuwa kigumu na kwa nini.', 'Waandike jambo moja walilojifunza na swali moja walilonalo.'),
          stage(4, 'Uimarishaji', 'Rudia hoja kuu na usahihishe makosa ya kawaida.', 'Wajibu maswali mawili ya haraka bila kuangalia daftari.'),
        ],
        assessment: `Maswali ya haraka: ${sample.join(' / ')}`,
        homework: 'Tafuta mfano mmoja wa mada hii nyumbani au sokoni na uueleze kwa sentensi tano.',
      };
    }
    return {
      objectives: [`Explain ${lesson.name.toLowerCase()} in their own words`, `Follow the steps of ${lesson.name.toLowerCase()} correctly`, 'Connect the topic to an example from life in Tanzania'],
      resources: ['Board and chalk', 'Textbook', 'Question cards', 'Real objects from around the school'],
      stages: [
        stage(0, 'Introduction', `Ask the class: ${lesson.check}`, 'Discuss in pairs and share first ideas.'),
        stage(1, 'New knowledge', `${lesson.summary} Show the steps: ${lesson.steps.join(' ')}`, 'Take notes and ask questions.'),
        stage(2, 'Application', `Work through this example: ${lesson.example}`, 'Work in groups of four and present the result.'),
        stage(3, 'Reflection', 'Ask students what was difficult and why.', 'Write one thing they learned and one question they still have.'),
        stage(4, 'Consolidation', 'Repeat the main points and correct common mistakes.', 'Answer two quick questions without looking at their notes.'),
      ],
      assessment: `Quick questions: ${sample.join(' / ')}`,
      homework: 'Find one example of this topic at home or at the market and describe it in five sentences.',
    };
  }
}
