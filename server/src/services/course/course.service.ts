import type { Prisma } from '../../generated/prisma/client.js';
import { checkAssignment, isEnrolled } from '../../persistence/access.repository.js';
import { forStudents, lessonPlanColumns } from '../../persistence/material.repository.js';
import { getLearningHistory, markedAnswers, topicKey } from '../../persistence/performance.repository.js';
import { isUniqueViolation, prisma } from '../../persistence/prisma.js';
import { progressOf, questionsOf } from '../../persistence/stored-lists.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { audit } from '../../utils/audit.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { mean, round1 } from '../../utils/numbers.js';
import { removeStoredFile } from '../../utils/stored-files.js';
import type { CourseInput } from '../../validators/course.validators.js';

const notAssigned = () => forbidden('COURSE_NOT_ASSIGNED', 'This course is assigned to another teacher.');

async function inSchool(user: AuthUser, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, schoolId: user.schoolId ?? undefined } });
  if (!course || !user.schoolId) throw notFound('The course');
  return course;
}

/**
 * Sequence messages 20 and 21: manageCourse, checkAssignment. Guards every change to a course.
 * Teachers need the assignment, administrators need the same school, everyone else is refused.
 */
export async function manageCourse(user: AuthUser, courseId: string) {
  const course = await inSchool(user, courseId);
  if (user.role === 'SCHOOL_ADMIN') return course;
  if (user.role !== 'TEACHER' || !(await checkAssignment(user.id, courseId))) throw notAssigned();
  return course;
}

/** The content of a course (materials, quizzes, marks) belongs to its teacher alone. */
export async function teachCourse(user: AuthUser, courseId: string) {
  const course = await inSchool(user, courseId);
  if (!(await checkAssignment(user.id, courseId))) throw notAssigned();
  return course;
}

/** Reading: the assigned teacher, the school's administrators and enrolled students. */
export async function readCourse(user: AuthUser, courseId: string) {
  if (user.role !== 'STUDENT') return manageCourse(user, courseId);
  const course = await inSchool(user, courseId);
  if (!(await isEnrolled(user.id, courseId))) throw forbidden('NOT_ENROLLED', 'Enrol in this course first.');
  return course;
}

const summary = {
  id: true, title: true, subject: true, form: true, description: true, topics: true, active: true, createdAt: true,
  teacher: { select: { id: true, fullName: true } },
  _count: { select: { enrollments: true, materials: { where: forStudents }, assignments: { where: { published: true } } } },
} satisfies Prisma.CourseSelect;

const present = ({ _count, ...course }: Prisma.CourseGetPayload<{ select: typeof summary }>) => ({
  ...course, students: _count.enrollments, materials: _count.materials, assignments: _count.assignments,
});

export async function listCourses(user: AuthUser) {
  if (user.role === 'STUDENT') return catalogue(user);
  const courses = await prisma.course.findMany({
    where: { schoolId: user.schoolId!, ...(user.role === 'TEACHER' ? { teacherId: user.id } : {}) },
    orderBy: [{ active: 'desc' }, { form: 'asc' }, { title: 'asc' }], select: summary,
  });
  return courses.map(present);
}

/** Active courses of the student's school, at the student's form or below (for revision). */
async function catalogue(user: AuthUser) {
  const student = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { form: true, enrollments: { select: { courseId: true } } } });
  const enrolled = new Set(student.enrollments.map((e) => e.courseId));
  const [courses, history] = await Promise.all([
    prisma.course.findMany({
      where: { schoolId: user.schoolId!, OR: [{ active: true, form: { lte: student.form! } }, { id: { in: [...enrolled] } }] },
      orderBy: [{ form: 'desc' }, { title: 'asc' }], select: summary,
    }),
    getLearningHistory(user.id),
  ]);
  return courses.map((course) => {
    const own = history.find((h) => h.courseId === course.id);
    return { ...present(course), enrolled: enrolled.has(course.id), progress: own?.progress ?? null, average: own?.average ?? null };
  });
}

export async function createCourse(user: AuthUser, input: CourseInput) {
  const teacherId = user.role === 'TEACHER' ? user.id : input.teacherId;
  if (!teacherId) throw badRequest('TEACHER_REQUIRED', 'Choose the teacher of this course.');
  await assertTeacher(teacherId, user.schoolId!);
  const { teacherId: _ignored, ...values } = input;
  const course = await uniqueTitle(() => prisma.course.create({ data: { ...values, teacherId, schoolId: user.schoolId! }, select: summary }));
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'COURSE_CREATED', entityType: 'Course', entityId: course.id, detail: { title: course.title } });
  return present(course);
}

async function uniqueTitle<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('COURSE_EXISTS', 'This form already has a course with this title.');
    throw error;
  }
}

async function assertTeacher(teacherId: string, schoolId: string): Promise<void> {
  const teacher = await prisma.user.count({ where: { id: teacherId, schoolId, role: 'TEACHER', status: 'ACTIVE' } });
  if (!teacher) throw badRequest('TEACHER_REQUIRED', 'Choose an active teacher of this school.');
}

export async function updateCourse(user: AuthUser, courseId: string, changes: Prisma.CourseUpdateInput) {
  await manageCourse(user, courseId);
  const course = await uniqueTitle(() => prisma.course.update({ where: { id: courseId }, data: changes, select: summary }));
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'COURSE_UPDATED', entityType: 'Course', entityId: courseId });
  return present(course);
}

/** Results, feedback and alerts that families have read are part of a student's record, so a course that has any can be closed but not deleted. */
export async function deleteCourse(user: AuthUser, courseId: string): Promise<void> {
  const course = await manageCourse(user, courseId);
  const records = await Promise.all([
    prisma.quizAttempt.count({ where: { assignment: { courseId } } }), prisma.message.count({ where: { courseId, kind: 'FEEDBACK' } }), prisma.alert.count({ where: { courseId, status: 'SENT' } }),
  ]);
  if (records.some(Boolean)) throw conflict('COURSE_HAS_RESULTS', 'This course holds student results, feedback or alerts. Close it instead of deleting it.');
  const files = await prisma.material.findMany({ where: { courseId, type: { in: ['DOCUMENT', 'VIDEO'] } }, select: { fileUrl: true } });
  await prisma.course.delete({ where: { id: courseId } });
  await Promise.all(files.map((file) => removeStoredFile(file.fileUrl)));
  await audit({ schoolId: user.schoolId, actorId: user.id, action: 'COURSE_DELETED', entityType: 'Course', entityId: courseId, detail: { title: course.title } });
}

export async function reassignCourse(admin: AuthUser, courseId: string, teacherId: string) {
  const before = await manageCourse(admin, courseId);
  await assertTeacher(teacherId, admin.schoolId!);
  const course = await prisma.course.update({ where: { id: courseId }, data: { teacherId }, select: summary });
  await audit({ schoolId: admin.schoolId, actorId: admin.id, action: 'COURSE_REASSIGNED', entityType: 'Course', entityId: courseId, detail: { from: before.teacherId, to: teacherId } });
  return present(course);
}

export async function enrol(user: AuthUser, courseId: string): Promise<void> {
  const course = await inSchool(user, courseId);
  const student = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { form: true } });
  if (!course.active) throw conflict('COURSE_CLOSED', 'This course is closed.');
  if (course.form > student.form!) throw forbidden('FORM_TOO_LOW', `This course is for Form ${course.form}.`);
  await prisma.enrollment.upsert({ where: { studentId_courseId: { studentId: user.id, courseId } }, create: { studentId: user.id, courseId }, update: {} });
}

export async function leaveCourse(user: AuthUser, courseId: string): Promise<void> {
  if (await prisma.quizAttempt.count({ where: { studentId: user.id, assignment: { courseId } } })) {
    throw conflict('COURSE_HAS_RESULTS', 'You already have results in this course. Ask your teacher if you need to leave it.');
  }
  // Without results there is nothing to keep, and the teacher must not be asked about someone who is gone.
  const theirs = { studentId: user.id, courseId };
  await prisma.$transaction([
    prisma.enrollment.deleteMany({ where: theirs }), prisma.alert.deleteMany({ where: { ...theirs, status: 'PENDING' } }),
  ]);
}

/** Everything one course page needs, shaped for the reader. */
/** What a student sees before joining: enough to decide, none of the content. */
async function preview(user: AuthUser, courseId: string) {
  const course = (await catalogue(user)).find((c) => c.id === courseId);
  if (!course) throw forbidden('NOT_ENROLLED', 'Enrol in this course first.');
  return { ...course, topicMastery: null, materials: [], assignments: [] };
}

export async function courseDetail(user: AuthUser, courseId: string) {
  const isStudent = user.role === 'STUDENT';
  if (isStudent && !(await isEnrolled(user.id, courseId))) return preview(user, courseId);
  await readCourse(user, courseId);
  const [course, materials, assignments, enrollment] = await Promise.all([
    prisma.course.findUniqueOrThrow({ where: { id: courseId }, select: summary }),
    prisma.material.findMany({
      where: { courseId, ...forStudents }, orderBy: { createdAt: 'asc' }, omit: { ...lessonPlanColumns, fileUrl: true },
    }),
    prisma.assignment.findMany({
      where: { courseId, ...(isStudent ? { published: true } : {}) }, orderBy: [{ published: 'asc' }, { dueDate: 'desc' }],
      omit: { questions: false },
      include: {
        _count: { select: { attempts: true } },
        attempts: { where: isStudent ? { studentId: user.id } : { status: 'SUBMITTED' }, orderBy: { submittedAt: 'desc' }, select: { id: true, status: true, score: true } },
      },
    }),
    isStudent ? prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId: user.id, courseId } }, select: { materialProgress: true } }) : null,
  ]);
  const progress = enrollment ? progressOf(enrollment) : {};
  const [history] = isStudent ? await getLearningHistory(user.id, courseId) : [];
  return {
    ...present(course), ...(isStudent && { enrolled: true }),
    progress: history?.progress ?? null, average: history?.average ?? null, topicMastery: history?.topics ?? null,
    materials: materials.map((material) => ({ ...material, completed: !!progress[material.id]?.completedAt })),
    // Only the number of questions: this list also goes to students who have not done the work yet.
    assignments: assignments.map(({ attempts, _count, questions, ...assignment }) => ({
      ...assignment, questionCount: questionsOf({ questions }).length,
      ...(isStudent
        ? { attemptsUsed: attempts.length, best: attempts.reduce<number | null>((top, a) => (a.score !== null && a.score > (top ?? -1) ? a.score : top), null), lastAttemptId: attempts[0]?.id ?? null, awaitingMarking: attempts.some((a) => a.status === 'SUBMITTED') }
        : { submissions: _count.attempts, toMark: attempts.length }),
    })),
  };
}

export async function courseStudents(user: AuthUser, courseId: string) {
  await manageCourse(user, courseId);
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId },
    select: { createdAt: true, riskLevel: true, student: { select: { id: true, fullName: true, regNo: true, form: true } } },
  });
  const rows = await Promise.all(enrollments.map(async ({ student, createdAt, riskLevel }) => {
    const [history] = await getLearningHistory(student.id, courseId);
    return {
      ...student, enrolledAt: createdAt,
      average: history?.average ?? null, trend: history?.trend ?? null, progress: history?.progress ?? 0, missed: history?.missed.length ?? 0,
      riskLevel,
    };
  }));
  return rows.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

const BANDS = [[0, 39], [40, 54], [55, 69], [70, 84], [85, 100]] as const;

export async function courseAnalytics(user: AuthUser, courseId: string) {
  const students = await courseStudents(user, courseId);
  const [assignments, answers] = await Promise.all([
    prisma.assignment.findMany({
      where: { courseId, published: true }, orderBy: { publishedAt: 'asc' },
      select: { id: true, title: true, attempts: { where: { status: 'GRADED' }, select: { studentId: true, score: true } } },
    }),
    markedAnswers({ courseId }),
  ]);
  const averages = students.flatMap((s) => (s.average === null ? [] : [s.average]));
  const topics = Map.groupBy(answers, (a) => topicKey(a.question.topic));
  return {
    students: students.length, average: averages.length ? round1(mean(averages)) : null, atRisk: students.filter((s) => s.riskLevel === 'HIGH').length,
    distribution: BANDS.map(([from, to]) => ({ band: `${from}-${to}`, students: averages.filter((a) => Math.floor(a) >= from && Math.floor(a) <= to).length })),
    assignments: assignments.map((a) => {
      const best = [...Map.groupBy(a.attempts, (x) => x.studentId).values()].map((list) => Math.max(...list.map((x) => x.score ?? 0)));
      return { id: a.id, title: a.title, average: best.length ? round1(mean(best)) : null, submitted: best.length };
    }),
    topics: [...topics.values()].map((list) => ({
      topic: list[0]!.question.topic.trim(), mastery: Math.round((list.reduce((sum, a) => sum + a.marksAwarded, 0) / list.reduce((sum, a) => sum + a.question.marks, 0)) * 100), answers: list.length,
    })).sort((a, b) => a.mastery - b.mastery),
  };
}
