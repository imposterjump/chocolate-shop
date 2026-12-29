// How the finished build copes with 200 people (NFR-PRF-02). The app has to run already: npm run build && npm start
//
//   npm run test:load             three rounds of 60 seconds
//   npm run test:load -- 15       shorter, to try it out
//
// Whoever shops looks at a page for a few seconds before the next one: each of the 200 asks for a page every 2 to 6
// seconds, at a moment of their own. The first round is without any pause and says how much is possible at all.
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';

const url = process.env.APP_URL ?? 'http://localhost:3000';
const seconds = Number(process.argv[2] ?? 60);
const PEOPLE = 200;
const TARGET = 500; // ms, for 95 of 100 pages
const PAGES = ['/en', '/ar/shop/the-rose-box', '/ar', '/en/shop/the-evening-box'];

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

async function visit(name, pause) {
  const times = [];
  let failed = 0;
  const load = busy();
  const end = performance.now() + seconds * 1000;
  const person = async (_, number) => {
    await sleep(pause ? Math.random() * 4000 : 0); // not all of them come in the same moment
    for (let page = number; performance.now() < end; page++) {
      const start = performance.now();
      try {
        const answer = await fetch(url + PAGES[page % PAGES.length]);
        await answer.arrayBuffer();
        if (answer.ok) times.push(performance.now() - start);
        else failed++;
      } catch {
        failed++;
      }
      await pause?.();
    }
  };
  await Promise.all(Array.from({ length: PEOPLE }, person));
  times.sort((a, b) => a - b);
  const [half, most, nearlyAll] = [0.5, 0.95, 0.99].map((part) => Math.round(times[Math.floor(times.length * part)]));
  console.log(
    `${name}: ${Math.round(times.length / seconds)} pages a second · 50% ${half} ms · 95% ${most} ms · 99% ${nearlyAll} ms · ${failed} failed · ${load()}`,
  );
  return failed === 0 && most < TARGET;
}

/** 200 orders within the same time, from a process of their own. Its report comes at the end. */
function order() {
  const args = ['--env-file-if-exists=.env', '--conditions=react-server', '--import', 'tsx', 'scripts/load-orders.ts'];
  const child = spawn(process.execPath, [...args, String(seconds)], { stdio: 'inherit' });
  return new Promise((done) => child.on('exit', (code) => done(code === 0)));
}

await visit('Without a pause');
const calm = await visit('200 people', reading);
const [ordered, whileOrdering] = await Promise.all([order(), visit('200 people, while 200 orders come in', reading)]);
if (!calm || !ordered || !whileOrdering) {
  console.error(`Not reached: 95% under ${TARGET} ms, no page and no order that breaks.`);
  process.exit(1);
}
