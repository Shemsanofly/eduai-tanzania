import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';

/**
 * Columns a query has to ask for by name. Questions carry the right answers and sessions are secrets, so returning a
 * whole row must never send them along. The others are long lists that few pages need.
 */
const onlyOnRequest = {
  user: { sessions: true, termReports: true },
  assignment: { questions: true },
  quizAttempt: { answers: true },
  enrollment: { materialProgress: true },
  payment: { sandboxState: true, sandboxPaid: true },
} satisfies Prisma.GlobalOmitConfig;

export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }), omit: onlyOnRequest });

/** An open transaction. */
export type Transaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
/** Either the shared client or an open transaction. */
export type Db = typeof prisma | Transaction;

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
