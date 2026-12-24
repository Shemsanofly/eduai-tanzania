import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Read when the configuration is loaded, so it has to be set before any import.
vi.hoisted(() => { process.env.RATE_LIMITS = 'on'; });
const { anonymous, as, classroom, PASSWORD } = await import('./helpers.js');

const login = (email: string, password: string, address = '10.0.0.1') => anonymous.post('/api/auth/login').set('X-Forwarded-For', address).send({ email, password });

describe('limits on signing in', () => {
  let room: Awaited<ReturnType<typeof classroom>>;
  const silence = vi.spyOn(console, 'error').mockImplementation(() => {});
  beforeAll(async () => { room = await classroom(); });
  afterAll(() => silence.mockRestore());

  it('stops guessing at one account, whatever address the request claims to come from', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i += 1) statuses.push((await login(room.student.email, `guess-${i}`, `10.0.0.${i}`)).status);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
    // Writing the address differently does not help.
    expect((await login(` ${room.student.email.toUpperCase()} `, 'guess')).status).toBe(429);
  });

  it('leaves the rest of the school alone, and does not count successful sign-ins', async () => {
    for (let i = 0; i < 12; i += 1) expect((await login(room.teacher.email, PASSWORD)).status).toBe(200);
    expect((await as(room.student).get('/auth/me')).status).toBe(200);
  });
});
