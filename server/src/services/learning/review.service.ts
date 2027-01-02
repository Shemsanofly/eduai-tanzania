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
      select: { id: true, title: true, form: true, subject: true, enrollments: { select: { average: true, gradedCount: true, riskLevel: true } } },
    }),
    prisma.enrollment.findMany({ where: mine, distinct: ['studentId'], select: { studentId: true } }),
    prisma.quizAttempt.count({ where: { status: 'SUBMITTED', assignment: mine } }),
    prisma.recommendation.count({ where: { ...mine, status: 'PENDING_REVIEW' } }),
    prisma.alert.count({ where: { ...mine, status: 'PENDING' } }),
    prisma.quizAttempt.findMany({
      where: { assignment: mine }, orderBy: [{ submittedAt: 'desc' }, { student: { fullName: 'asc' } }], take: 8,
      select: { id: true, status: true, score: true, submittedAt: true, assignment: { select: { id: true, title: true } }, student: { select: { fullName: true } } },
    }),
    prisma.enrollment.findMany({
      where: { ...mine, riskLevel: { in: ['HIGH', 'MEDIUM'] } }, orderBy: [{ riskScore: 'desc' }, { student: { fullName: 'asc' } }], take: 6,
      select: { average: true, gradedCount: true, riskLevel: true, riskScore: true, courseId: true, course: { select: { title: true } }, student: { select: { id: true, fullName: true } } },
    }),
    prisma.assignment.count({ where: { ...mine, published: false } }),
  ]);
  return {
    stats: { courses: courses.length, students: students.length, toMark, pendingRecommendations: recommendations, pendingAlerts: alerts, drafts },
    courses: courses.map(({ enrollments, ...course }) => {
      const graded = enrollments.filter((e) => e.gradedCount > 0);
      return {
        ...course, students: enrollments.length,
        average: graded.length ? Math.round(graded.reduce((sum, e) => sum + e.average, 0) / graded.length) : null,
        atRisk: graded.filter((e) => e.riskLevel === 'HIGH').length,
      };
    }),
    recent: recent.map(({ student, ...attempt }) => ({ ...attempt, student: student.fullName })),
    needsAttention: records.map(({ student, course, gradedCount, average, ...record }) => ({
      ...record, average: gradedCount ? average : null, course: course.title, studentId: student.id, student: student.fullName })),
  };
}
