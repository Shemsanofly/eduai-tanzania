import type { Prisma } from '../../generated/prisma/client.js';
import { teachesStudent, verifyLink } from '../../persistence/access.repository.js';
import { getLearningHistory } from '../../persistence/performance.repository.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';
import { mean, round1 } from '../../utils/numbers.js';
import { sendSMS } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';

/**
 * Sequence messages 38 and 39: viewReport(studentId), verifyLink(parentId, studentId).
 * The single guard in front of everything about one student. The role decides which relation is checked,
 * and the id in the address is never trusted.
 */
export async function assertMayView(user: AuthUser, studentId: string): Promise<void> {
  if (user.role === 'PARENT') {
    if (!(await verifyLink(user.id, studentId))) throw forbidden('NOT_LINKED', 'You can only view students linked to your account.');
    return;
  }
  if (user.role === 'STUDENT') {
    if (user.id !== studentId) throw forbidden('NOT_ALLOWED', 'You can only view your own report.');
    return;
  }
  if (!(await prisma.student.count({ where: { userId: studentId, schoolId: user.schoolId! } }))) throw notFound('The student');
  if (user.role === 'TEACHER' && !(await teachesStudent(user.id, studentId))) throw forbidden('NOT_YOUR_STUDENT', 'You do not teach this student.');
}

/** Sequence message 40: getReport(). A teacher's view covers the courses that teacher is assigned to. */
export async function getReport(studentId: string, teacherId?: string) {
  const [student, history, courses, feedback, records] = await Promise.all([
    prisma.student.findUniqueOrThrow({ where: { userId: studentId }, include: { user: { select: { fullName: true } }, school: { select: { name: true, region: true } } } }),
    getLearningHistory(studentId),
    prisma.course.findMany({ where: { enrollments: { some: { studentId } }, teacherId }, select: { id: true, teacher: { select: { userId: true, user: { select: { fullName: true } } } } } }),
    prisma.feedback.findMany({
      where: { studentId, course: { teacherId } }, orderBy: { createdAt: 'desc' }, take: 20,
      select: { id: true, body: true, createdAt: true, course: { select: { title: true } }, teacher: { select: { user: { select: { fullName: true } } } } },
    }),
    prisma.performanceRecord.findMany({ where: { studentId } }),
  ]);
  const teachers = new Map(courses.map((c) => [c.id, { id: c.teacher.userId, fullName: c.teacher.user.fullName }]));
  const visible = history.filter((h) => teachers.has(h.courseId));
  const averages = visible.flatMap((h) => (h.average === null ? [] : [h.average]));
  return {
    student: { id: studentId, fullName: student.user.fullName, regNo: student.regNo, form: student.form, school: student.school.name, region: student.school.region },
    generatedAt: new Date(),
    overall: {
      average: averages.length ? round1(mean(averages)) : null,
      progress: visible.length ? Math.round(mean(visible.map((h) => h.progress))) : 0,
      assignmentsDone: visible.reduce((sum, h) => sum + h.assignmentsDone, 0), assignmentsTotal: visible.reduce((sum, h) => sum + h.assignmentsTotal, 0),
      missed: visible.reduce((sum, h) => sum + h.missed.length, 0),
    },
    courses: visible.map((h) => ({ ...h, teacher: teachers.get(h.courseId)!, riskLevel: records.find((r) => r.courseId === h.courseId)?.riskLevel ?? 'NOT_ASSESSED' })),
    feedback: feedback.map(({ course, teacher, ...f }) => ({ ...f, course: course.title, teacher: teacher.user.fullName })),
  };
}
export type StudentReport = Awaited<ReturnType<typeof getReport>>;

export async function viewReport(user: AuthUser, studentId: string): Promise<StudentReport> {
  await assertMayView(user, studentId);
  const report = await getReport(studentId, user.role === 'TEACHER' ? user.id : undefined);
  return user.role === 'PARENT' || user.role === 'STUDENT' ? forFamilies(report) : report;
}

/** The risk level is the engine's opinion. Families hear about it only through an alert a teacher has approved. */
const forFamilies = (report: StudentReport): StudentReport => ({ ...report, courses: report.courses.map((course) => ({ ...course, riskLevel: 'NOT_ASSESSED' })) });

export async function parentOverview(parentId: string) {
  const links = await prisma.parentStudentLink.findMany({ where: { parentId }, orderBy: { createdAt: 'asc' }, select: { relationship: true, studentId: true } });
  return Promise.all(links.map(async ({ studentId, relationship }) => {
    const { student, overall, courses, feedback } = await getReport(studentId);
    const results = courses.flatMap((c) => c.results.map((r) => ({ ...r, course: c.title }))).sort((a, b) => b.at.getTime() - a.at.getTime());
    const alerts = await prisma.alert.count({ where: { studentId, status: 'SENT' } });
    return {
      ...student, relationship, overall, alerts, latestFeedback: feedback[0] ?? null, recentResults: results.slice(0, 5),
      courses: courses.map(({ courseId, title, average, trend, progress, teacher }) => ({ courseId, title, average, trend, progress, teacher })),
    };
  }));
}

/** Freezes every active student's report under a term name and tells the families. */
export async function publishTermReports(admin: AuthUser, term: string): Promise<number> {
  const schoolId = admin.schoolId!;
  const students = await prisma.student.findMany({
    where: { schoolId, user: { status: 'ACTIVE' }, enrollments: { some: {} } }, include: { user: { select: { fullName: true } }, parentLinks: { select: { parentId: true } } },
  });
  if (!students.length) throw conflict('NO_STUDENTS', 'No student is enrolled in a course yet.');
  const snapshots = await Promise.all(students.map(async (s) => ({ studentId: s.userId, term, data: JSON.parse(JSON.stringify(forFamilies(await getReport(s.userId)))) as Prisma.InputJsonValue })));
  await prisma.$transaction(async (tx) => {
    // Two administrators may press the button together. The second waits here and then finds the term published.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`term:${schoolId}`}))`;
    if (await tx.academicReport.count({ where: { term, student: { schoolId } } })) throw conflict('TERM_PUBLISHED', 'Reports for this term are already published.');
    await tx.academicReport.createMany({ data: snapshots });
  });
  for (const student of students) {
    const message = { type: 'REPORT_PUBLISHED', content: templates.reportPublished(student.user.fullName, term) };
    await sendSMS({ ...message, userIds: [student.userId], link: '/app/reports' });
    await sendSMS({ ...message, userIds: student.parentLinks.map((l) => l.parentId), link: `/app/children/${student.userId}` });
  }
  await audit({ schoolId, actorId: admin.id, action: 'REPORTS_PUBLISHED', entityType: 'AcademicReport', detail: { term, students: students.length } });
  return students.length;
}

export async function termReports(user: AuthUser, studentId: string) {
  await assertMayView(user, studentId);
  // A snapshot holds every course, which is more than one subject teacher may see.
  if (user.role === 'TEACHER') throw forbidden('NOT_ALLOWED', 'Term reports are for families and administrators.');
  return prisma.academicReport.findMany({ where: { studentId }, orderBy: { publishedAt: 'desc' } });
}

export async function termReport(user: AuthUser, studentId: string, reportId: string) {
  const report = (await termReports(user, studentId)).find((r) => r.id === reportId);
  if (!report) throw notFound('The report');
  return { term: report.term, data: report.data as unknown as StudentReport };
}

export async function publishedTerms(schoolId: string) {
  const terms = await prisma.academicReport.groupBy({ by: ['term'], where: { student: { schoolId } }, _count: true, _max: { publishedAt: true }, orderBy: { _max: { publishedAt: 'desc' } } });
  return terms.map((t) => ({ term: t.term, students: t._count, publishedAt: t._max.publishedAt }));
}

export async function schoolReport(schoolId: string) {
  const [school, students, teachers, parents, courses, records, forms] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: schoolId }, select: { name: true, region: true, district: true } }),
    prisma.student.count({ where: { schoolId, user: { status: 'ACTIVE' } } }),
    prisma.user.count({ where: { schoolId, role: 'TEACHER', status: 'ACTIVE' } }),
    prisma.parent.count({ where: { links: { some: { student: { schoolId } } } } }),
    prisma.course.findMany({
      where: { schoolId, active: true }, orderBy: [{ form: 'asc' }, { title: 'asc' }],
      select: { id: true, title: true, form: true, subject: true, teacher: { select: { user: { select: { fullName: true } } } }, _count: { select: { enrollments: true, assignments: { where: { published: true } } } } },
    }),
    prisma.performanceRecord.findMany({ where: { course: { schoolId }, gradedCount: { gt: 0 } }, select: { courseId: true, studentId: true, average: true, riskLevel: true } }),
    prisma.student.groupBy({ by: ['form'], where: { schoolId, user: { status: 'ACTIVE' } }, _count: true, orderBy: { form: 'asc' } }),
  ]);
  const risk = (level: string) => records.filter((r) => r.riskLevel === level).length;
  return {
    school, generatedAt: new Date(),
    totals: { students, teachers, parents, activeCourses: courses.length, average: records.length ? round1(mean(records.map((r) => r.average))) : null, atRisk: new Set(records.filter((r) => r.riskLevel === 'HIGH').map((r) => r.studentId)).size },
    risk: { HIGH: risk('HIGH'), MEDIUM: risk('MEDIUM'), LOW: risk('LOW') },
    forms: forms.map((f) => ({ form: f.form, students: f._count })),
    courses: courses.map((c) => {
      const own = records.filter((r) => r.courseId === c.id);
      return {
        id: c.id, title: c.title, form: c.form, subject: c.subject, teacher: c.teacher.user.fullName, students: c._count.enrollments, assignments: c._count.assignments,
        average: own.length ? round1(mean(own.map((r) => r.average))) : null, atRisk: own.filter((r) => r.riskLevel === 'HIGH').length,
      };
    }),
  };
}
export type SchoolReport = Awaited<ReturnType<typeof schoolReport>>;
