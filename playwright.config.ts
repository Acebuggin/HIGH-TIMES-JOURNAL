import { defineConfig, devices } from '@playwright/test';

/**
 * Acceptance suite for the customer and owner journeys.
 *
 * Local run (uses the installed Chrome, no browser download):
 *   PLAYWRIGHT_CHANNEL=chrome npx playwright test
 *
 * CI installs bundled Chromium and runs without PLAYWRIGHT_CHANNEL.
 */
const channel = process.env.PLAYWRIGHT_CHANNEL;

export default defineConfig({
  testDir: './tests/e2e',
  // Cold CI runners compile each route on first visit; give assertions room.
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : [['list']],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel: channel as 'chrome' } : {}) },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: true,
    timeout: 240_000,
    // Keep the dev server's diagnostics in CI when a browser journey fails.
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
