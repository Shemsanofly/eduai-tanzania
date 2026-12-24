import { defineConfig, devices } from '@playwright/test';

/**
 * Runs the real API and the production build of the client on their own ports, against a database of its own,
 * so a test run never touches the development data.
 */
const database = process.env.E2E_DATABASE_URL ?? 'postgresql://eduai:eduai_dev@localhost:5432/eduai_e2e?schema=public';
const secret = 'only-for-the-browser-tests-0123456789';

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 0,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5174', locale: 'en-GB', timezoneId: 'Africa/Dar_es_Salaam', actionTimeout: 10_000, screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 850 } } }],
  webServer: [
    {
      command: 'npm run db:migrate && npm run db:seed && npx tsx src/server.ts',
      cwd: '../server', url: 'http://localhost:4100/api/health', timeout: 90_000,
      env: {
        DATABASE_URL: database, PORT: '4100', CLIENT_ORIGIN: 'http://localhost:5174', NODE_ENV: 'development', RATE_LIMITS: 'off',
        JWT_SECRET: secret, PAYMENT_CALLBACK_SECRET: secret, PAYMENT_GATEWAY: 'sandbox', SMS_PROVIDER: 'sandbox', UPLOAD_DIR: 'uploads/e2e',
        // Never call a paid model from a test.
        ANTHROPIC_API_KEY: '', AI_MODEL: '',
      },
    },
    { command: 'npx vite build --logLevel warn && npx vite preview --port 5174 --strictPort', cwd: '../client', url: 'http://localhost:5174', timeout: 90_000, env: { API_URL: 'http://localhost:4100' } },
  ],
});
