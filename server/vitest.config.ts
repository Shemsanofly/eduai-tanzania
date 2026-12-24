import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/global-setup.ts',
    include: ['tests/**/*.test.ts'],
    testTimeout: 20_000,
    // Files run in parallel against one database. Every fixture creates its own school, so they never meet.
    maxWorkers: 6,
  },
});
