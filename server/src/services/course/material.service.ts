import { rm } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { prisma } from '../../persistence/prisma.js';
import type { AuthUser } from '../../persistence/user.repository.js';
import { AppError, badRequest, notFound } from '../../utils/errors.js';
import { contentMatches, kindOf } from '../../utils/file-signature.js';
import type { MaterialInput } from '../../validators/course.validators.js';
import { readCourse, teachCourse } from './course.service.js';

export interface UploadedFile {
  path: string;
  filename: string;
  originalname: string;
  size: number;
}
const storedPath = (name: string) => path.join(env.uploadDir, path.basename(name));
export const discardUpload = (file?: UploadedFile) => (file ? rm(file.path, { force: true }) : Promise.resolve());

/** Sequence messages 22 and 23: uploadMaterial(file), saveMaterial(). */
export async function uploadMaterial(user: AuthUser, courseId: string, input: MaterialInput, file?: UploadedFile) {
  await teachCourse(user, courseId);
  const { type, title, topic, description } = input;
  const base = { courseId, type, title, topic, description };
  if (input.type === 'NOTE') return saveMaterial({ ...base, body: input.body });
  if (input.type === 'LINK') return saveMaterial({ ...base, fileUrl: input.url });

  if (!file) throw badRequest('FILE_REQUIRED', 'Choose a file to upload.');
  const kind = kindOf(path.extname(file.originalname));
  if (!kind || kind.family !== input.type || !(await contentMatches(file.path, kind))) {
    throw badRequest('FILE_TYPE_NOT_ALLOWED', 'This type of file is not allowed, or its content does not match its name.');
  }
  const limit = input.type === 'VIDEO' ? env.MAX_VIDEO_MB : env.MAX_DOCUMENT_MB;
  if (file.size > limit * 1024 * 1024) throw new AppError(413, 'FILE_TOO_LARGE', `The file must be smaller than ${limit} MB.`);
  return saveMaterial({ ...base, fileUrl: file.filename, fileName: file.originalname.slice(0, 200), mimeType: kind.mime, sizeBytes: file.size });
}

async function saveMaterial(data: Parameters<typeof prisma.material.create>[0]['data']) {
  return prisma.material.create({ data, omit: { fileUrl: true } });
}

async function findMaterial(id: string) {
  const material = await prisma.material.findUnique({ where: { id } });
  if (!material) throw notFound('The material');
  return material;
}

export async function openMaterial(user: AuthUser, id: string) {
  const material = await findMaterial(id);
  await readCourse(user, material.courseId);
  if (user.role === 'STUDENT') {
    await prisma.materialProgress.upsert({ where: { studentId_materialId: { studentId: user.id, materialId: id } }, create: { studentId: user.id, materialId: id }, update: {} });
  }
  const progress = await prisma.materialProgress.findUnique({ where: { studentId_materialId: { studentId: user.id, materialId: id } } });
  const { fileUrl, ...rest } = material;
  return { ...rest, url: material.type === 'LINK' ? fileUrl : null, completed: !!progress?.completedAt };
}

/** Material.download(): the only way to a file, and only for people who may read the course. */
export async function downloadMaterial(user: AuthUser, id: string) {
  const material = await findMaterial(id);
  await readCourse(user, material.courseId);
  if (material.type === 'LINK' || !material.fileUrl) throw notFound('The file');
  return { path: storedPath(material.fileUrl), fileName: material.fileName ?? 'file', mimeType: material.mimeType ?? 'application/octet-stream' };
}

export async function setMaterialProgress(user: AuthUser, id: string, completed: boolean): Promise<void> {
  const material = await findMaterial(id);
  await readCourse(user, material.courseId);
  const completedAt = completed ? new Date() : null;
  await prisma.materialProgress.upsert({
    where: { studentId_materialId: { studentId: user.id, materialId: id } }, create: { studentId: user.id, materialId: id, completedAt }, update: { completedAt },
  });
}

export async function updateMaterial(user: AuthUser, id: string, changes: { title?: string; topic?: string; description?: string; body?: string }) {
  const material = await findMaterial(id);
  await teachCourse(user, material.courseId);
  const { body, ...rest } = changes;
  return prisma.material.update({ where: { id }, data: { ...rest, ...(material.type === 'NOTE' && body ? { body } : {}) }, omit: { fileUrl: true } });
}

export async function deleteMaterial(user: AuthUser, id: string): Promise<void> {
  const material = await findMaterial(id);
  await teachCourse(user, material.courseId);
  await prisma.material.delete({ where: { id } });
  if (material.type !== 'LINK' && material.fileUrl) await rm(storedPath(material.fileUrl), { force: true });
}
