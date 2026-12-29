import { execFileSync } from 'node:child_process';
import { afterAll, expect, test } from 'vitest';
import { db } from '@/server/db';
import { password, removePeople } from './people';

afterAll(async () => {
  await removePeople();
  await db.$disconnect();
});

// The script runs without Next.js. Whatever auth.ts loads has to work there too, or no server ever gets its first owner
test('the first owner can be made on a new server, and only once', () => {
  const ensure = () =>
    execFileSync(process.execPath, ['--import', 'tsx', '--conditions=react-server', 'scripts/ensure-owner.ts'], {
      encoding: 'utf8',
      env: { ...process.env, OWNER_EMAIL: 'first@test.example', OWNER_PASSWORD: password },
    });
  ensure();
  expect(ensure()).toContain('There is an owner already.');
}, 30_000);
