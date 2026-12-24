import { isUniqueViolation, prisma } from '../../persistence/prisma.js';
import { audit } from '../../utils/audit.js';
import { randomCode } from '../../utils/codes.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';
import { publish } from '../../utils/events.js';
import type { LinkRequest } from '../../validators/user.validators.js';

async function createLink(parentId: string, student: { userId: string; schoolId: string }, relationship: string, actorId: string) {
  try {
    const link = await prisma.parentStudentLink.create({ data: { parentId, studentId: student.userId, relationship } });
    await audit({ schoolId: student.schoolId, actorId, action: 'PARENT_LINKED', entityType: 'ParentStudentLink', entityId: link.id });
    await publish('parent.linked', { parentId, studentId: student.userId });
    return link;
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('ALREADY_LINKED', 'This parent is already linked to this student.');
    throw error;
  }
}

/** Parent.linkStudent: the registration number alone is not enough, because classmates know it. */
export async function linkStudent(parentId: string, request: LinkRequest) {
  const student = await prisma.student.findFirst({
    where: { regNo: request.regNo, linkCode: request.linkCode, school: { code: request.schoolCode, status: 'ACTIVE' }, user: { status: 'ACTIVE' } },
  });
  if (!student) throw badRequest('LINK_DETAILS_WRONG', 'These details do not match a student. Check the school code, registration number and parent code.');
  return createLink(parentId, student, request.relationship, parentId);
}

export async function linkByAdmin(adminId: string, schoolId: string, parentEmail: string, studentId: string, relationship: string) {
  const student = await prisma.student.findFirst({ where: { userId: studentId, schoolId } });
  if (!student) throw notFound('The student');
  const parent = await prisma.user.findFirst({ where: { email: parentEmail, role: 'PARENT' } });
  if (!parent) throw badRequest('PARENT_NOT_FOUND', 'No parent account uses this email.');
  return createLink(parent.id, student, relationship, adminId);
}

export async function linkedStudents(parentId: string) {
  const links = await prisma.parentStudentLink.findMany({
    where: { parentId },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true, relationship: true,
      student: { select: { userId: true, regNo: true, form: true, user: { select: { fullName: true } }, school: { select: { name: true } } } },
    },
  });
  return links.map(({ id, relationship, student }) => ({
    linkId: id, relationship, studentId: student.userId, fullName: student.user.fullName, regNo: student.regNo, form: student.form, school: student.school.name,
  }));
}

export async function unlink(where: { id: string; parentId?: string; schoolId?: string }, actorId: string): Promise<void> {
  const link = await prisma.parentStudentLink.findFirst({
    where: { id: where.id, parentId: where.parentId, student: where.schoolId ? { schoolId: where.schoolId } : undefined },
    include: { student: { select: { schoolId: true } } },
  });
  if (!link) throw notFound('The link');
  await prisma.parentStudentLink.delete({ where: { id: link.id } });
  await audit({ schoolId: link.student.schoolId, actorId, action: 'PARENT_UNLINKED', entityType: 'ParentStudentLink', entityId: link.id });
}

export async function schoolLinks(schoolId: string) {
  const links = await prisma.parentStudentLink.findMany({
    where: { student: { schoolId } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, relationship: true, createdAt: true,
      parent: { select: { user: { select: { fullName: true, email: true, phone: true } } } },
      student: { select: { userId: true, regNo: true, form: true, user: { select: { fullName: true } } } },
    },
  });
  return links.map(({ parent, student, ...link }) => ({
    ...link, parent: parent.user, student: { id: student.userId, fullName: student.user.fullName, regNo: student.regNo, form: student.form },
  }));
}

export async function renewLinkCode(adminId: string, schoolId: string, studentId: string): Promise<string> {
  const { count } = await prisma.student.updateMany({ where: { userId: studentId, schoolId }, data: { linkCode: randomCode(8) } });
  if (!count) throw notFound('The student');
  await audit({ schoolId, actorId: adminId, action: 'LINK_CODE_RENEWED', entityType: 'Student', entityId: studentId });
  return (await prisma.student.findUniqueOrThrow({ where: { userId: studentId } })).linkCode;
}
