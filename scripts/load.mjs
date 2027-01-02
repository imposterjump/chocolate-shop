// How the finished build copes with 200 people (NFR-PRF-02). The app has to run already: npm run build && npm start
//
//   npm run test:load               three rounds: 20 seconds as fast as possible, then twice 60 seconds
//   npm run test:load -- 15         shorter, to try it out
//   npm run test:load -- 300 500    the last round for five minutes with 500 orders (P6-01)
//   APP_URL=http://localhost:3000,http://localhost:3001 npm run test:load      two copies, everybody uses both
//
// Whoever shops looks at a page for a few seconds before the next one: each of the 200 asks for a page every 2 to 6
// seconds, at a moment of their own. In the last round orders come in, and the owner works in the admin.
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';

const copies = (process.env.APP_URL ?? 'http://localhost:3000').split(',');
const [seconds, orders] = [Number(process.argv[2] ?? 60), Number(process.argv[3] ?? 200)];
const PEOPLE = 200;
const TARGET = 500; // ms, for 95 of 100 pages
const PAGES = ['/en', '/ar/shop/the-rose-box', '/ar', '/en/shop', '/en/shop/the-evening-box'];
const ADMIN = ['', '/orders', '/orders?tab=all&sort=placed', '/clients', '/stock', '/codes', '?period=all'].map(
  (page) => `/en/admin${page}`,
);

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const reading = () => sleep(2000 + Math.random() * 4000);

/** How busy this whole PC is. It is server, database and visitors at once. */
function busy() {
  const sum = () =>
    cpus().reduce(
      (all, { times }) => [all[0] + times.idle, all[1] + Object.values(times).reduce((a, b) => a + b)],
      [0, 0],
    );
  const [idle, total] = sum();
  return () => {
    const [idleNow, totalNow] = sum();
    return `${Math.round(100 - ((idleNow - idle) / (totalNow - total)) * 100)}% of the PC`;
  };
}

/** `people` ask for `pages` one after the other. Whether all of them came, and 95 of 100 in time. */
async function visit(name, { pause, pages = PAGES, people = PEOPLE, long = seconds, headers }) {
  const times = [];
  let failed = 0;
  const load = busy();
  const end = performance.now() + long * 1000;
  const person = async (_, number) => {
    await sleep(pause ? Math.random() * 4000 : 0); // not all of them come in the same moment
    for (let page = number; performance.now() < end; page++) {
      const start = performance.now();
      try {
        const address = copies[page % copies.length] + pages[page % pages.length];
        const answer = await fetch(address, { headers, redirect: 'manual' }); // sent to the sign-in counts as failed
        await answer.arrayBuffer();
        if (answer.ok) times.push(performance.now() - start);
        else failed++;
      } catch {
        failed++;
      }
      await pause?.();
    }
  };
  await Promise.all(Array.from({ length: people }, person));
  times.sort((a, b) => a - b);
  const [half, most, nearlyAll] = [0.5, 0.95, 0.99].map((part) => Math.round(times[Math.floor(times.length * part)]));
  console.log(
    `${name}: ${(times.length / long).toFixed(1)} pages a second · 50% ${half} ms · 95% ${most} ms · 99% ${nearlyAll} ms · ${failed} failed · ${load()}`,
  );
  return failed === 0 && most < TARGET;
}

/** The orders, evenly over the same time, from a process of their own. Its report comes at the end. */
function order() {
  const args = ['--env-file-if-exists=.env', '--conditions=react-server', '--import', 'tsx', 'scripts/load-orders.ts'];
  const child = spawn(process.execPath, [...args, String(seconds), String(orders)], {
    stdio: 'inherit',
    env: { ...process.env, APP_URL: copies[0] },
  });
  return new Promise((done) => child.on('exit', (code) => done(code === 0)));
}

/** The owner of .env, signed in once. */
async function signIn() {
  const { OWNER_EMAIL: email, OWNER_PASSWORD: password } = process.env;
  const answer = await fetch(`${copies[0]}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: copies[0] },
    body: JSON.stringify({ email, password }),
  });
  if (!answer.ok) throw new Error(`The owner cannot sign in: ${answer.status}`);
  const cookie = answer.headers.getSetCookie().map((one) => one.split(';')[0]);
  return { cookie: cookie.join('; ') };
}

const headers = await signIn();
await visit('Without a pause', { long: Math.min(seconds, 20) });
const calm = await visit('200 people', { pause: reading, long: Math.min(seconds, 60) });
const together = await Promise.all([
  order(),
  visit(`200 people, while ${orders} orders come in`, { pause: reading }),
  visit('The owner in the admin meanwhile', { pause: reading, pages: ADMIN, people: 1, headers }),
]);
if (!calm || together.includes(false)) {
  console.error(`Not reached: 95% under ${TARGET} ms, no page and no order that breaks.`);
  process.exit(1);
}
