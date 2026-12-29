import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';

// Outside Next.js some packages do not start, next-intl for one. The sample orders use the services of the shop, so one
// import too many there would leave `npm run db:reset` with an empty shop

test('the sample orders can be loaded by a script', { timeout: 30_000 }, () => {
  const code = "import('./prisma/sample-orders.ts').then((all) => console.log(Object.keys(all).join()))";
  const options = ['node_modules/tsx/dist/cli.mjs', '--conditions=react-server', '-e', code];
  const env = { ...process.env, DATABASE_URL: 'postgresql://nobody@localhost:1/none' };
  expect(execFileSync(process.execPath, options, { env, encoding: 'utf8' })).toContain('addOrders');
});
