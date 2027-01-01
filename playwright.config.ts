import { defineConfig, devices } from '@playwright/test';

const port = 8788;
/** Set BASE_URL to test a site that is already online. */
const online = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  // Long enough for a slow or busy computer.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [['list']],
  use: {
    baseURL: online ?? `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // This browser build crashes on Windows when several copies run at once.
    { name: 'webkit', workers: 1, retries: 1, use: { ...devices['Desktop Safari'] } },
    { name: 'phone', use: { ...devices['Galaxy S9+'], viewport: { width: 360, height: 740 } } },
    { name: 'iphone', workers: 1, retries: 1, use: { ...devices['iPhone 13'] } },
    { name: 'ipad', workers: 1, retries: 1, use: { ...devices['iPad (gen 7)'] } },
  ],
  // Serves dist/ the way Cloudflare does, including the _headers file.
  webServer: online ? undefined : {
    command: `npx wrangler dev --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
