import { defineConfig, devices } from '@playwright/test';

/**
 * E2E (TRD §7, SYSTEM_ARCHITECTURE §4): test-mode build (window.__bb) served by `vite preview` on 4190.
 * `npm run e2e` runs chromium; firefox/webkit are smoke projects run separately.
 *
 * 4190 is on the restricted-port lists of Firefox and WebKit (ManageSieve). Firefox gets a pref
 * override; WebKit has none, so run it on another port:
 *   E2E_PORT=4290 npx playwright test --project=webkit
 */
const PORT = Number(process.env.E2E_PORT ?? 4190);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build:test && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1280, height: 800 },
        launchOptions: { firefoxUserPrefs: { 'network.security.ports.banned.override': String(PORT) } },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
  ],
});
