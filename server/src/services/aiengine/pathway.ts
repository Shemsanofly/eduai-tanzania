import type { Language } from '../../generated/prisma/client.js';
import type { CourseHistory } from '../../persistence/performance.repository.js';
import type { ActivityKind } from '../../persistence/stored-lists.js';

/** Below this mastery a topic needs more practice. */
export const WEAK_BELOW = 60;
const MAX_WEAK_TOPICS = 2;

export interface PathwayInput {
  history: CourseHistory;
  language: Language;
  firstName: string;
  materials: { id: string; topic: string; title: string; done: boolean }[];
  /** Published, still open, attempts left. */
  openWork: { id: string; topic: string; title: string }[];
  /** A course outside the student's timetable that matches one of their interests. */
  interest: { topic: string } | null;
}
export interface PathwayActivity {
  kind: ActivityKind;
  topic: string;
  materialId?: string;
  assignmentId?: string;
}
export interface Pathway {
  weakTopics: string[];
  activities: PathwayActivity[];
  content: string;
}

const sameTopic = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** AIEngine.buildPathway(): from the weakest topics to concrete activities, in the order they should be done. */
export function buildPathway({ history, language, firstName, materials, openWork, interest }: PathwayInput): Pathway {
  const weak = history.topics
    .filter((t) => t.mastery !== null && t.mastery < WEAK_BELOW)
    .sort((a, b) => a.mastery! - b.mastery!)
    .slice(0, MAX_WEAK_TOPICS);

  const activities: PathwayActivity[] = [];
  for (const { topic } of weak) {
    activities.push({ kind: 'REVISIT_TOPIC', topic });
    const about = materials.filter((m) => sameTopic(m.topic, topic));
    const reading = about.find((m) => !m.done) ?? about[0];
    if (reading) activities.push({ kind: 'READ_MATERIAL', topic, materialId: reading.id });
    activities.push({ kind: 'PRACTICE_QUESTIONS', topic });
    const work = openWork.find((w) => sameTopic(w.topic, topic));
    if (work) activities.push({ kind: 'REVISION_EXERCISE', topic, assignmentId: work.id });
  }
  if (!weak.length) {
    const next = history.topics.find((t) => t.mastery === null);
    const reading = materials.find((m) => !m.done && (!next || sameTopic(m.topic, next.topic)));
    if (next) activities.push({ kind: 'NEXT_TOPIC', topic: next.topic, materialId: reading?.id });
    else if (reading) activities.push({ kind: 'READ_MATERIAL', topic: reading.topic, materialId: reading.id });
  }
  if (interest) activities.push({ kind: 'EXPLORE_INTEREST', topic: interest.topic });

  return { weakTopics: weak.map((w) => w.topic), activities, content: describe(weak, history, language, firstName) };
}

function describe(weak: { topic: string; mastery: number | null }[], history: CourseHistory, language: Language, name: string): string {
  const list = (and: string) => weak.map((w) => `${w.topic} (${w.mastery}%)`).join(` ${and} `);
  // Good topic marks do not make a missed quiz or a clear fall in results good news.
  const steady = !history.missed.length && (history.trend === null || history.trend > -10);
  if (language === 'SW') {
    if (!weak.length && !steady) return `${name}, unaelewa mada za ${history.title}, lakini umekosa kazi au matokeo yako ya karibuni yameshuka. Fuata hatua zilizo hapa chini na umuulize mwalimu wako ukikwama.`;
    return weak.length
      ? `${name}, matokeo yako ya ${history.title} yanaonyesha unahitaji mazoezi zaidi ya ${list('na')}. Anza kwa kupitia tena mada, kisha soma nyenzo ulizopewa, halafu jibu maswali ya mazoezi bila kuangalia majibu.`
      : `Hongera ${name}! Unaendelea vizuri katika ${history.title}. Uko tayari kwa hatua inayofuata.`;
  }
  if (!weak.length && !steady) return `${name}, you understand the topics of ${history.title}, but you missed work or your latest results fell. Follow the steps below and ask your teacher if you get stuck.`;
  return weak.length
    ? `${name}, your results in ${history.title} show that you need more practice in ${list('and')}. Start by going back over the topic, then read the material below, then answer the practice questions without looking at the answers.`
    : `Well done, ${name}. You are doing well in ${history.title} and you are ready for the next step.`;
}
