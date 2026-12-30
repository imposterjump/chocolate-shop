import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { expect, test, vi } from 'vitest';

// The image is built without a single setting, and every file is loaded while that happens. On a PC with an .env nobody
// notices when one of them already wants to read something: what comes from `env` belongs into a function.
test('every file of the server can be loaded without settings', async () => {
  for (const name of Object.keys(parseEnv(readFileSync('.env.example', 'utf8')))) vi.stubEnv(name, undefined);
  vi.stubEnv('NEXT_PHASE', 'phase-production-build');
  const files = globSync('src/server/**/*.ts').filter((file) => !file.endsWith('start.ts')); // it starts the timer
  expect(files.length).toBeGreaterThan(50);
  for (const file of files) await import(resolve(file));
});
