import { prisma } from './prisma.js';

/** Sequence message 21: checkAssignment(teacherId, courseId). Business rule 3. */
export async function checkAssignment(teacherId: string, courseId: string): Promise<boolean> {
  return (await prisma.course.count({ where: { id: courseId, teacherId } })) === 1;
}

/** Sequence message 39: verifyLink(parentId, studentId). Business rule 2. */
export async function verifyLink(parentId: string, studentId: string): Promise<boolean> {
  return (await prisma.parentStudentLink.count({ where: { parentId, studentId } })) === 1;
}

/** True when the student is enrolled in at least one course this teacher is assigned to. */
export async function teachesStudent(teacherId: string, studentId: string): Promise<boolean> {
  return (await prisma.enrollment.count({ where: { studentId, course: { teacherId } } })) > 0;
}

export async function isEnrolled(studentId: string, courseId: string): Promise<boolean> {
  return (await prisma.enrollment.count({ where: { studentId, courseId } })) === 1;
}

/**
 * Business rule 7. The expiry date is compared here, on every call, so premium stops at the right
 * moment even if the scheduled job that moves the subscription to EXPIRED has not run yet.
 */
export async function isPremiumActive(schoolId: string): Promise<boolean> {
  return (await prisma.subscription.count({ where: { schoolId, status: 'ACTIVE', expiry: { gt: new Date() } } })) > 0;
}
