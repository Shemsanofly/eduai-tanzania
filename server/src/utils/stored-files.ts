import { rm } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

export const storedPath = (name: string) => path.join(env.uploadDir, path.basename(name));

/** Called after the database row is gone. A file nobody can reach any more is not worth failing the request. */
export async function removeStoredFile(name: string | null): Promise<void> {
  if (name) await rm(storedPath(name), { force: true }).catch((error: unknown) => console.error('[files] could not remove', name, error));
}
