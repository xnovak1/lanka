import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 60_000,
  use: { browserName: 'chromium', viewport: { width: 1280, height: 720 } },
});
