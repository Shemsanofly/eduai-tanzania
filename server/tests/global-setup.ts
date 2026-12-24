import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { config } from 'dotenv';

/**
 * Applies the migrations to the test database. Nothing is deleted: every test makes its own school,
 * so data from earlier runs does not matter. On an empty database this also tests the migrations.
 */
export default function setup(): void {
  config({ path: path.resolve(import.meta.dirname, '../../.env'), quiet: true });
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !/test/.test(new URL(url).pathname)) {
    throw new Error('TEST_DATABASE_URL must point to a separate database whose name contains "test".');
  }
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
