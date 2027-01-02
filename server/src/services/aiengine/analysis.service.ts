import type { AlertType, Prisma } from '../../generated/prisma/client.js';
import { isPremiumActive } from '../../persistence/access.repository.js';
import { forStudents } from '../../persistence/material.repository.js';
import { getLearningHistory, type CourseHistory } from '../../persistence/performance.repository.js';
import { isUniqueViolation, prisma } from '../../persistence/prisma.js';
import { progressOf } from '../../persistence/stored-lists.js';
import { publish } from '../../utils/events.js';
import { DAY_MS } from '../../utils/numbers.js';
import { buildPathway } from './pathway.js';
import { saveRecommendation } from './recommendation.repository.js';
import { MODEL_VERSION, predictRisk, type RiskAssessment } from './risk.js';

/** The same concern is not raised again for the same child and course within this time. */
const ALERT_QUIET_DAYS = 14;
const DECLINE_POINTS = 15;

/** Sequence messages 8 to 12: analysePerformance, getLearningHistory, predictRisk and buildPathway, saveRecommendation, requestReview. */
export async function analysePerformance(studentId: string, courseId: string): Promise<void> {
  const [history] = await getLearningHistory(studentId, courseId);
  if (!history?.results.length) return;
  const student = await prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { id: true, fullName: true, language: true, schoolId: true, form: true, interests: true } });
  const risk = await assess(studentId, history);

  const [enrollment, materials, work, interest] = await Promise.all([
    prisma.enrollment.findUniqueOrThrow({ where: { studentId_courseId: { studentId, courseId } }, select: { materialProgress: true } }),
    prisma.material.findMany({ where: { courseId, ...forStudents }, orderBy: { createdAt: 'asc' }, select: { id: true, topic: true, title: true } }),
    prisma.assignment.findMany({
      where: { courseId, published: true, dueDate: { gt: new Date() } }, orderBy: { dueDate: 'asc' },
      include: { _count: { select: { attempts: { where: { studentId } } } } },
    }),
    matchingInterest(student),
  ]);
  const progress = progressOf(enrollment);
  const pathway = buildPathway({
    history, language: student.language, firstName: student.fullName.split(' ')[0]!,
    materials: materials.map((m) => ({ ...m, done: !!progress[m.id]?.completedAt })),
    openWork: work.filter((w) => w._count.attempts < w.maxAttempts),
    interest,
  });
  if (!pathway.activities.length) return;

  const evidence = {
    average: history.average, trend: history.trend, progress: history.progress, missed: history.missed.map((m) => m.title),
    topics: history.topics, risk: risk && { level: risk.level, score: risk.score, factors: risk.factors },
  } as unknown as Prisma.InputJsonValue;
  const { id, isNew } = await saveRecommendation({ ...pathway, studentId, courseId, schoolId: student.schoolId!, language: student.language, evidence });
  if (isNew) await publish('recommendation.reviewRequested', { recommendationId: id });
}

/** Question 8: recommend content "based on performance and interests". Suggests a course the student could still join. */
async function matchingInterest(student: { id: string; schoolId: string | null; form: number | null; interests: string[] }) {
  if (!student.interests.length) return null;
  const course = await prisma.course.findFirst({
    where: { schoolId: student.schoolId!, active: true, form: { lte: student.form! }, subject: { in: student.interests, mode: 'insensitive' }, enrollments: { none: { studentId: student.id } } },
  });
  return course && { topic: course.title };
}

async function assess(studentId: string, history: CourseHistory): Promise<RiskAssessment | null> {
  const risk = predictRisk(history);
  if (!risk) return null;
  const values = {
    average: history.average ?? 0, gradedCount: history.results.length, riskLevel: risk.level, riskScore: risk.score,
    riskFactors: risk.factors as unknown as Prisma.InputJsonValue, modelVersion: MODEL_VERSION, assessedAt: new Date(),
  };
  await prisma.enrollment.updateMany({ where: { studentId, courseId: history.courseId }, data: values });
  return risk;
}

/** Sequence messages 30 to 33: readPerformance, detectRisk, saveAlert(PENDING), requestAlertReview. Returns the number of new alerts. */
export async function detectRisk(studentId: string, courseId?: string): Promise<number> {
  const [histories, student] = await Promise.all([
    getLearningHistory(studentId, courseId),
    prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { fullName: true } }),
  ]);
  let created = 0;
  for (const history of histories) {
    const risk = await assess(studentId, history);
    if (!risk) continue;
    const evidence = { average: history.average, trend: history.trend, progress: history.progress, missed: history.missed.map((m) => m.title), risk };
    for (const concern of concerns(student.fullName, history, risk)) {
      if (await saveAlert(studentId, history.courseId, concern, evidence as unknown as Prisma.InputJsonValue)) created += 1;
    }
  }
  return created;
}

interface Concern {
  type: AlertType;
  message: string;
  messageSw: string;
}

function concerns(name: string, history: CourseHistory, risk: RiskAssessment): Concern[] {
  const found: Concern[] = [];
  const average = history.average === null ? null : Math.round(history.average);
  // Two results at least: one bad quiz is not a pattern.
  if (risk.level === 'HIGH' && history.results.length >= 2) {
    found.push({
      type: 'AT_RISK',
      message: `${name} is finding ${history.title} difficult. The average is ${average}% so far. Please talk about it at home and contact the teacher about extra support.`,
      messageSw: `${name} anapata ugumu katika ${history.title}. Wastani wake kwa sasa ni ${average}%. Tafadhali zungumza naye nyumbani na uwasiliane na mwalimu kuhusu msaada wa ziada.`,
    });
  } else if (history.trend !== null && history.trend <= -DECLINE_POINTS) {
    const fall = Math.abs(Math.round(history.trend));
    found.push({
      type: 'DECLINING',
      message: `${name}'s recent results in ${history.title} are ${fall} points lower than before.`,
      messageSw: `Matokeo ya hivi karibuni ya ${name} katika ${history.title} yameshuka kwa alama ${fall}.`,
    });
  }
  if (history.missed.length) {
    const titles = history.missed.map((m) => `"${m.title}"`).join(', ');
    found.push({
      type: 'MISSED_WORK',
      message: `${name} did not hand in this work for ${history.title}: ${titles}.`,
      messageSw: `${name} hakuwasilisha kazi hii ya ${history.title}: ${titles}.`,
    });
  }
  return found;
}

async function saveAlert(studentId: string, courseId: string, concern: Concern, evidence: Prisma.InputJsonValue): Promise<boolean> {
  const recent = await prisma.alert.count({
    where: { studentId, courseId, type: concern.type, OR: [{ status: 'PENDING' }, { createdAt: { gt: new Date(Date.now() - ALERT_QUIET_DAYS * DAY_MS) } }] },
  });
  if (recent) return false;
  try {
    const alert = await prisma.alert.create({ data: { studentId, courseId, ...concern, evidence } });
    await publish('alert.reviewRequested', { alertId: alert.id });
    return true;
  } catch (error) {
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

/** Checks every student in the given courses. */
export async function scanCourses(courseIds: string[]): Promise<{ checked: number; created: number }> {
  const enrollments = await prisma.enrollment.findMany({ where: { courseId: { in: courseIds }, student: { status: 'ACTIVE' } } });
  let created = 0;
  for (const { studentId, courseId } of enrollments) created += await detectRisk(studentId, courseId);
  return { checked: enrollments.length, created };
}

/** The scheduled check, for schools whose premium services are active. */
export async function scanPremiumSchools(): Promise<void> {
  const schools = await prisma.school.findMany({ where: { status: 'ACTIVE' }, select: { id: true, courses: { where: { active: true }, select: { id: true } } } });
  for (const school of schools) if (await isPremiumActive(school.id)) await scanCourses(school.courses.map((c) => c.id));
}
