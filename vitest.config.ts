import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts', 'tools/src/**/*.test.ts'],
    environment: 'node',
    reporters: ['dot'],
    // Full AI matches take well over the 5 s default on slower machines such as CI runners.
    testTimeout: 60_000,
  },
});
