import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './tests/test-database.ts';

// Far away from Dubai on purpose. On a PC in the UAE a function that uses the computer's own time would pass every test.
process.env.TZ = 'America/New_York';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // 'server-only' stops server code from reaching the browser. Outside Next.js it would also stop the tests.
    alias: { 'server-only': fileURLToPath(new URL('./tests/empty.ts', import.meta.url)) },
  },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          env: {
            DATABASE_URL: testDatabaseUrl(),
            UPLOADS_DIR: join(tmpdir(), `shop-test-${process.pid}`),
            SMTP_PORT: '1026',
            VAPID_PUBLIC_KEY: 'public',
            VAPID_PRIVATE_KEY: 'private',
            VAPID_SUBJECT: 'mailto:shop@example.com',
          },
          globalSetup: './tests/integration/migrate.ts',
          setupFiles: './tests/integration/quiet.ts',
          // Its navigation asks for 'next/navigation' in a way that only a bundler understands
          server: { deps: { inline: ['next-intl'] } },
          fileParallelism: false,
          testTimeout: 15_000, // pictures are drawn and passwords worked out, which takes its time on a busy PC
        },
      },
    ],
  },
});
