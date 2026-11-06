import { defineConfig, devices } from '@playwright/test';

/**
 * `chromium`: bundled Chromium, runs in CI. Headless, so WebGPU is usually
 * unavailable and the default-backend test exercises the WebGL2 fallback.
 * `webgpu-chrome`: installed Google Chrome with the GPU enabled, local only.
 * It asserts the WebGPU backend.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  reporter: [['list']],
  outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 720 } },
  webServer: {
    command: 'pnpm --filter @truce-or-war/web preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'webgpu-chrome',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        launchOptions: { args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] },
      },
    },
  ],
});
