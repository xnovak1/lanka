import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/{client,server}/**/*.test.ts'],
    // Tests that play whole Matches take several times longer on GitHub's machines.
    testTimeout: 30_000,
  },
});
