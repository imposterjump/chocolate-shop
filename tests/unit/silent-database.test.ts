import { type AddressInfo, createServer, type Socket } from 'node:net';
import { afterAll, expect, test, vi } from 'vitest';

// A database that is there and never says a word, as when its disk hangs or a firewall swallows the answers.
// Without a limit every page would load for ever

const WELCOME = Buffer.from('5200000008000000005a0000000549', 'hex'); // "signed in" and "ready", as PostgreSQL says it
const open: Socket[] = [];
afterAll(() => {
  for (const socket of open) socket.destroy();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** The health check of an app with a database of its own, which lets one in or does not even do that. */
async function healthWith({ letsIn }: { letsIn: boolean }) {
  const silent = createServer((socket) => {
    open.push(socket);
    if (letsIn) socket.once('data', () => socket.write(WELCOME));
  }).unref();
  await new Promise<void>((ready) => silent.listen(0, '127.0.0.1', ready));
  vi.stubEnv('DATABASE_URL', `postgresql://nobody@127.0.0.1:${(silent.address() as AddressInfo).port}/none`);
  vi.stubGlobal('db', undefined); // the one that is kept during development
  vi.resetModules();
  return (await import('@/server/queries/health')).databaseAnswers;
}

test('the health check says no after a while, instead of waiting for ever', { timeout: 20_000 }, async () => {
  const [accepts, letsIn] = [await healthWith({ letsIn: false }), await healthWith({ letsIn: true })];
  expect(await Promise.all([accepts(), letsIn()])).toEqual([false, false]);
  expect(open.length).toBe(2); // both did ask
});
