import { defineConfig, devices } from '@playwright/test';

// E2E tests run against a running stack (default: vite dev server proxying to the backend).
// E2E_BASE_URL=http://localhost for the docker compose stack. PW_CHANNEL=chrome uses an installed Chrome.
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    locale: 'bg-BG',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    channel: process.env.PW_CHANNEL || undefined,
  },
});
