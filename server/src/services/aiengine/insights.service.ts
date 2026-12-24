import type { Language } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { mean, round1 } from '../../utils/numbers.js';
import { WEAK_BELOW } from './pathway.js';
import { MODEL_VERSION } from './risk.js';

/**
 * "Generate intelligent reports for teachers and administrators" (Question 8, AI engine function 4).
 * Sentences built from measured values, so every claim can be checked against the tables beside it.
 */
export async function generateInsights(scope: { courseId: string } | { schoolId: string }, language: Language) {
  const where = 'courseId' in scope ? { courseId: scope.courseId } : { course: { schoolId: scope.schoolId } };
  const [records, answers] = await Promise.all([
    prisma.performanceRecord.findMany({ where: { ...where, gradedCount: { gt: 0 } }, include: { course: { select: { id: true, title: true } } } }),
    prisma.attemptAnswer.findMany({
      where: { marksAwarded: { not: null }, attempt: { assignment: 'courseId' in scope ? { courseId: scope.courseId } : { course: { schoolId: scope.schoolId } } } },
      select: { marksAwarded: true, question: { select: { topic: true, marks: true } } },
    }),
  ]);
  const sw = language === 'SW';
  const insights: { tone: 'good' | 'attention' | 'neutral'; text: string }[] = [];
  if (!records.length) return { modelVersion: MODEL_VERSION, insights };

  const average = round1(mean(records.map((r) => r.average)));
  insights.push({
    tone: average >= 60 ? 'good' : 'attention',
    text: sw ? `Wastani wa jumla ni ${average}% kutokana na rekodi ${records.length} za wanafunzi.` : `The overall average is ${average}%, from ${records.length} student records.`,
  });
  const high = records.filter((r) => r.riskLevel === 'HIGH').length;
  insights.push(high
    ? { tone: 'attention', text: sw ? `Rekodi ${high} kati ya ${records.length} zinaonyesha hatari kubwa. Anza na hao.` : `${high} of ${records.length} records show high risk. Start with those students.` }
    : { tone: 'good', text: sw ? 'Hakuna mwanafunzi aliye katika hatari kubwa kwa sasa.' : 'No student is at high risk at the moment.' });

  const topics = new Map<string, { earned: number; possible: number }>();
  for (const { marksAwarded, question } of answers) {
    const entry = topics.get(question.topic) ?? { earned: 0, possible: 0 };
    topics.set(question.topic, { earned: entry.earned + marksAwarded!, possible: entry.possible + question.marks });
  }
  const ranked = [...topics].map(([topic, t]) => ({ topic, mastery: Math.round((t.earned / t.possible) * 100) })).sort((a, b) => a.mastery - b.mastery);
  const [weakest] = ranked;
  const strongest = ranked.at(-1);
  if (weakest && weakest.mastery < WEAK_BELOW) {
    insights.push({ tone: 'attention', text: sw ? `Mada ngumu zaidi ni ${weakest.topic}: majibu sahihi ni ${weakest.mastery}%. Fikiria kuifundisha tena.` : `${weakest.topic} is the hardest topic: ${weakest.mastery}% of marks earned. Consider teaching it again.` });
  }
  if (strongest && strongest !== weakest) {
    insights.push({ tone: 'good', text: sw ? `Mada inayoeleweka zaidi ni ${strongest.topic} (${strongest.mastery}%).` : `${strongest.topic} is the best understood topic (${strongest.mastery}%).` });
  }
  if ('schoolId' in scope) {
    const byCourse = Map.groupBy(records, (r) => r.course.title);
    const courses = [...byCourse].map(([title, list]) => ({ title, average: Math.round(mean(list.map((r) => r.average))) })).sort((a, b) => a.average - b.average);
    if (courses.length > 1) {
      const low = courses[0]!;
      const top = courses.at(-1)!;
      insights.push({ tone: 'neutral', text: sw ? `${top.title} inaongoza kwa wastani wa ${top.average}%; ${low.title} iko chini kwa ${low.average}%.` : `${top.title} leads with an average of ${top.average}%. ${low.title} is lowest at ${low.average}%.` });
    }
  }
  return { modelVersion: MODEL_VERSION, insights };
}
