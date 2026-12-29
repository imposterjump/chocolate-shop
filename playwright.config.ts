import { defineConfig, devices } from '@playwright/test';

try {
  process.loadEnvFile();
} catch {
  // No .env: the variables are already set.
}
const address = process.env.APP_URL ?? 'http://localhost:3000';

// What a phone really shows while the bars of its browser are visible
const phone = { ...devices['Pixel 7'], channel: 'msedge', viewport: { width: 390, height: 664 } };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Edge is already on this PC, so nothing has to be downloaded. Phase 6 adds Firefox and WebKit.
  use: { baseURL: address, channel: 'msedge', timezoneId: 'Asia/Dubai', trace: 'retain-on-failure' },
  testIgnore: 'changes.test.ts',
  projects: [
    { name: 'team', testMatch: 'team.setup.ts' },
    { name: 'phone-en', dependencies: ['team'], use: { ...phone, locale: 'en-AE' } },
    { name: 'phone-ar', dependencies: ['team'], use: { ...phone, locale: 'ar-AE' } },
    {
      name: 'desktop-en',
      dependencies: ['team'],
      use: { ...devices['Desktop Edge'], channel: 'msedge', locale: 'en-AE' },
    },
    {
      name: 'alone',
      dependencies: ['phone-en', 'phone-ar', 'desktop-en'],
      testIgnore: [],
      testMatch: 'changes.test.ts',
      workers: 1,
      use: { ...phone, locale: 'en-AE' },
    },
  ],
  webServer: {
    command: 'npm run build && npm start',
    url: `${address}/api/health`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
