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
    res.status(known.status).json({ error: { code: known.code, message: known.message, details: known.details } });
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
  const type = (error as { type?: string } | null)?.type;
  if (type === 'entity.parse.failed') return new AppError(400, 'VALIDATION_FAILED', 'The request is not valid JSON.');
  if (type === 'entity.too.large') return new AppError(413, 'FILE_TOO_LARGE', 'The request is too large.');
  return null;
}
