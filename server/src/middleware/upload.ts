import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { badRequest } from '../utils/errors.js';
import { kindOf } from '../utils/file-signature.js';

mkdirSync(env.uploadDir, { recursive: true });

/** Files get a random name, so nothing in the original name can reach the file system. */
export const uploadMaterialFile = multer({
  storage: multer.diskStorage({
    destination: env.uploadDir,
    filename: (_req, file, done) => done(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: Math.max(env.MAX_DOCUMENT_MB, env.MAX_VIDEO_MB) * 1024 * 1024, files: 1, fields: 12 },
  // Browsers send the name as UTF-8. Without this, names with accents are stored garbled.
  defParamCharset: 'utf8',
  fileFilter: (_req, file, done) => {
    if (kindOf(path.extname(file.originalname))) done(null, true);
    else done(badRequest('FILE_TYPE_NOT_ALLOWED', 'This type of file is not allowed.'));
  },
}).single('file');
