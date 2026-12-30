import { defineConfig, devices } from '@playwright/test';

try {
  process.loadEnvFile();
} catch {
  // No .env: the variables are already set.
}
const address = process.env.APP_URL ?? 'http://localhost:3000';

const ALONE = ['arrivals.test.ts', 'changes.test.ts', 'order.test.ts', 'ordering.test.ts', 'settings.test.ts'];

// What a phone really shows while the bars of its browser are visible
const phone = { ...devices['Pixel 7'], channel: 'msedge', viewport: { width: 390, height: 664 } };
const iphone = { ...devices['iPhone 15'], viewport: { width: 390, height: 664 } };

/** Somebody who was here before. The welcome of the first visit has its own tests, in entry.test.ts */
const known = { name: 'entry', value: '1', domain: new URL(address).hostname, path: '/', expires: -1 };
const storageState = {
  cookies: [{ ...known, httpOnly: false, secure: false, sameSite: 'Lax' as const }],
  origins: [],
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Edge is already on this PC. WebKit is the engine of Safari: `npx playwright install webkit` brings it. Phase 6 adds Firefox
  use: { baseURL: address, timezoneId: 'Asia/Dubai', trace: 'retain-on-failure', storageState },
  testIgnore: ALONE,
  projects: [
    { name: 'team', testMatch: 'team.setup.ts', use: { channel: 'msedge' } },
    { name: 'phone-en', dependencies: ['team'], use: { ...phone, locale: 'en-AE' } },
    { name: 'phone-ar', dependencies: ['team'], use: { ...phone, locale: 'ar-AE' } },
    {
      name: 'desktop-en',
      dependencies: ['team'],
      use: { ...devices['Desktop Edge'], channel: 'msedge', locale: 'en-AE' },
    },
    {
      // The way to an order, in the engine that every browser on an iPhone uses
      name: 'iphone',
      dependencies: ['team'],
      testMatch:
        /(account|cart|checkout|dashboard|desk|entry|find|grid|info|item|languages|list|members|notify|order-page|pages|paying)\.test\.ts/,
      use: { ...iphone, locale: 'en-AE' },
    },
    {
      name: 'alone',
      dependencies: ['phone-en', 'phone-ar', 'desktop-en', 'iphone'],
      testIgnore: [],
      testMatch: ALONE,
      workers: 1,
      use: { ...phone, locale: 'en-AE' },
    },
    {
      name: 'alone-ar',
      dependencies: ['alone'],
      testIgnore: [],
      testMatch: 'order.test.ts',
      workers: 1,
      use: { ...phone, locale: 'ar-AE' },
    },
    {
      name: 'alone-desktop',
      dependencies: ['alone-ar'],
      testIgnore: [],
      testMatch: 'order.test.ts',
      workers: 1,
      use: { ...devices['Desktop Edge'], channel: 'msedge', locale: 'en-AE' },
    },
    {
      name: 'alone-iphone',
      dependencies: ['alone-desktop'],
      testIgnore: [],
      testMatch: ['order.test.ts', 'ordering.test.ts'],
      workers: 1,
      use: { ...iphone, locale: 'en-AE' },
    },
  ],
  webServer: {
    command: 'npm run build && npm start',
    url: `${address}/api/health`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
