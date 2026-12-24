import type { Prisma } from '../generated/prisma/client.js';
import { prisma, type Db } from '../persistence/prisma.js';

interface AuditEntry {
  schoolId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string;
  detail?: Prisma.InputJsonValue;
}

export async function audit(entry: AuditEntry, db: Db = prisma): Promise<void> {
  await db.auditLog.create({ data: entry });
}
