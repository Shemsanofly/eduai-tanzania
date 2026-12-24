import type { Request } from 'express';
import { z, type ZodType } from 'zod';
import { badRequest } from '../utils/errors.js';

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  throw badRequest(
    'VALIDATION_FAILED',
    'Some of the information is missing or not valid.',
    result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
  );
}

export const body = <T>(req: Request, schema: ZodType<T>): T => parse(schema, req.body);
export const query = <T>(req: Request, schema: ZodType<T>): T => parse(schema, req.query);

export function idParam(req: Request, name = 'id'): string {
  return parse(z.object({ [name]: z.uuid() }), { [name]: req.params[name] })[name] as string;
}
