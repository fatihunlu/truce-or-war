import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests:
 *   `chromium`       bundled Chromium, runs in CI. Headless, so WebGPU is usually
 *                    unavailable and the default-backend test exercises the WebGL2 fallback.
 *   `webgpu-chrome`  installed Google Chrome with the GPU enabled, local only; asserts WebGPU.
 * Determinism: the same replay fixture in Chromium, Firefox and WebKit.
 */
const smoke = 'smoke.spec.ts';
const determinism = 'determinism.spec.ts';

export default defineConfig({
  testDir: 'e2e',
  // CI's software-rendered Chromium runs about 3x slower than a dev machine, and the
  // smoke tests there sit near a minute each, so CI gets a wider margin.
  timeout: process.env.CI ? 180_000 : 60_000,
  reporter: [['list']],
  outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 720 } },
  webServer: {
    command: 'pnpm --filter @truce-or-war/web preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', testMatch: smoke, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'webgpu-chrome',
      testMatch: smoke,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        launchOptions: { args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] },
      },
    },
    { name: 'chromium-determinism', testMatch: determinism, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox-determinism', testMatch: determinism, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-determinism', testMatch: determinism, use: { ...devices['Desktop Safari'] } },
  ],
});
