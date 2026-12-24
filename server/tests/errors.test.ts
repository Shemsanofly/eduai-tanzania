import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { anonymous, as, classroom } from './helpers.js';

describe('requests that make no sense', () => {
  it('are answered as mistakes of the caller, not of the server', async () => {
    const { teacher, course } = await classroom();
    const nul = await as(teacher).patch(`/courses/${course.id}`, { description: 'a\u0000b' });
    expect(nul.status).toBe(400);
    expect((await as(teacher).get('/courses?search=%00')).status).toBeLessThan(500);
    expect((await anonymous.get('/api/courses/%E0%A4%A')).status).toBeLessThan(500);
    const charset = await anonymous.post('/api/auth/login').set('Content-Type', 'application/json; charset=klingon').send('{}');
    expect(charset.status).toBe(415);
    const gzip = await anonymous.post('/api/auth/login').set('Content-Type', 'application/json').set('Content-Encoding', 'gzip').send('not gzip');
    expect(gzip.status).toBe(400);
    expect(gzip.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('configuration in production', () => {
  const start = (extra: Record<string, string>) =>
    spawnSync(process.execPath, ['--import', 'tsx', '-e', "import('./src/config/env.ts').then(() => console.log('READY'))"], {
      cwd: path.resolve(import.meta.dirname, '..'), encoding: 'utf8',
      env: { PATH: process.env.PATH, NODE_ENV: 'production', DATABASE_URL: 'postgresql://x', JWT_SECRET: 'j'.repeat(40), PAYMENT_CALLBACK_SECRET: 'p'.repeat(40), PAYMENT_GATEWAY: 'sandbox', ALLOW_SANDBOX_PAYMENTS: '', ...extra },
    });

  it('refuses simulated payments unless they are allowed on purpose', () => {
    expect(start({}).stderr).toContain('ALLOW_SANDBOX_PAYMENTS');
    expect(start({ ALLOW_SANDBOX_PAYMENTS: 'true' }).stdout).toContain('READY');
  });
});
