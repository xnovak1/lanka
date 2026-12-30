import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  // Plays in real time, about 35 seconds on a fast machine.
  timeout: 120_000,
  use: { browserName: 'chromium', viewport: { width: 1280, height: 720 } },
});
