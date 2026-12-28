import { defineConfig, devices } from '@playwright/test';

try {
  process.loadEnvFile();
} catch {
  // No .env: the variables are already set.
}
const address = process.env.APP_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Edge is already on this PC, so nothing has to be downloaded. Phase 6 adds Firefox and WebKit.
  use: { baseURL: address, channel: 'msedge', timezoneId: 'Asia/Dubai', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone-ar', use: { ...devices['Pixel 7'], channel: 'msedge', locale: 'ar-AE' } },
    { name: 'desktop-en', use: { ...devices['Desktop Edge'], channel: 'msedge', locale: 'en-AE' } },
  ],
  webServer: {
    command: 'npm run build && npm start',
    url: `${address}/api/health`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
