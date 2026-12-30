import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  // Plays in real time, about 20 seconds on a fast machine and 50 on a slow one.
  timeout: 120_000,
  use: { browserName: 'chromium', viewport: { width: 1280, height: 720 } },
});
