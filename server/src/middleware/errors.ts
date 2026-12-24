import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError, notFound } from '../utils/errors.js';

export function unknownRoute(_req: Request, _res: Response): void {
  throw notFound('This address');
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  const known = toAppError(error);
  if (known) {
    res.removeHeader('Content-Disposition');
    res.status(known.status).type('json').json({ error: { code: known.code, message: known.message, details: known.details } });
    return;
  }
  console.error(error);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Try again.' } });
}

function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    return error.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'FILE_TOO_LARGE', 'The file is too large.')
      : new AppError(400, 'UPLOAD_FAILED', 'The file could not be uploaded.');
  }
  if (error instanceof URIError) return new AppError(400, 'VALIDATION_FAILED', 'The address is not valid.');
  const { type, status, code, expose } = (error ?? {}) as { type?: string; status?: number; code?: string; expose?: boolean };
  if (type === 'entity.parse.failed') return new AppError(400, 'VALIDATION_FAILED', 'The request is not valid JSON.');
  if (type === 'entity.too.large') return new AppError(413, 'FILE_TOO_LARGE', 'The request is too large.');
  // A stored file that has disappeared from the disk.
  if (code === 'ENOENT' && status === 404) return notFound('The file');
  // Express, its body parsers and its file server mark the errors that the caller caused.
  if (expose && status && status >= 400 && status < 500) return new AppError(status, 'VALIDATION_FAILED', 'The request is not valid.');
  return null;
}
