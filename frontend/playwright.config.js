import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: process.env.TRACKER_TEST_URL || 'http://127.0.0.1:5173',
    channel: process.env.TRACKER_CHROME_CHANNEL || undefined,
    trace: 'off',
  },
});
