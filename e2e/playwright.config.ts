import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  // A test that needs a second try is broken, so it must fail.
  retries: 0,
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:13000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'sign in', testMatch: 'auth.setup.ts' },
    {
      name: 'chromium',
      testMatch: '*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['sign in'],
    },
  ],
});
