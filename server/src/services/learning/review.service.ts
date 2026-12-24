import { prisma } from '../../persistence/prisma.js';
import { scanCourses } from '../aiengine/analysis.service.js';
import { generateInsights } from '../aiengine/insights.service.js';

/** `learning` is the only package besides `course` that may use the AI engine, so controllers come through here. */
export { generateInsights };
export * as chatTutor from '../aiengine/tutor.service.js';

export async function scanMyCourses(teacherId: string) {
  const courses = await prisma.course.findMany({ where: { teacherId, active: true }, select: { id: true } });
  return scanCourses(courses.map((c) => c.id));
}

export async function teacherDashboard(teacherId: string) {
  const mine = { course: { teacherId } };
  const [courses, students, toMark, recommendations, alerts, recent, records, drafts] = await Promise.all([
    prisma.course.findMany({
      where: { teacherId, active: true }, orderBy: [{ form: 'asc' }, { title: 'asc' }],
      select: { id: true, title: true, form: true, subject: true, _count: { select: { enrollments: true } }, performanceRecords: { where: { gradedCount: { gt: 0 } }, select: { average: true, riskLevel: true } } },
    }),
    prisma.enrollment.findMany({ where: mine, distinct: ['studentId'], select: { studentId: true } }),
    prisma.quizAttempt.count({ where: { status: 'SUBMITTED', assignment: mine } }),
    prisma.recommendation.count({ where: { ...mine, status: 'PENDING_REVIEW' } }),
    prisma.alert.count({ where: { ...mine, status: 'PENDING' } }),
    prisma.quizAttempt.findMany({
      where: { assignment: mine }, orderBy: { submittedAt: 'desc' }, take: 8,
      select: { id: true, status: true, score: true, submittedAt: true, assignment: { select: { id: true, title: true } }, student: { select: { user: { select: { fullName: true } } } } },
    }),
    prisma.performanceRecord.findMany({
      where: { ...mine, riskLevel: { in: ['HIGH', 'MEDIUM'] } }, orderBy: { riskScore: 'desc' }, take: 6,
      select: { average: true, gradedCount: true, riskLevel: true, riskScore: true, courseId: true, course: { select: { title: true } }, student: { select: { userId: true, user: { select: { fullName: true } } } } },
    }),
    prisma.assignment.count({ where: { ...mine, published: false } }),
  ]);
  return {
    stats: { courses: courses.length, students: students.length, toMark, pendingRecommendations: recommendations, pendingAlerts: alerts, drafts },
    courses: courses.map(({ performanceRecords, _count, ...course }) => ({
      ...course, students: _count.enrollments,
      average: performanceRecords.length ? Math.round(performanceRecords.reduce((sum, r) => sum + r.average, 0) / performanceRecords.length) : null,
      atRisk: performanceRecords.filter((r) => r.riskLevel === 'HIGH').length,
    })),
    recent: recent.map(({ student, ...attempt }) => ({ ...attempt, student: student.user.fullName })),
    needsAttention: records.map(({ student, course, gradedCount, average, ...record }) => ({
      ...record, average: gradedCount ? average : null, course: course.title, studentId: student.userId, student: student.user.fullName })),
  };
}
