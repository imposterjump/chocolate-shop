// What a customer waits for (NFR-PRF-01, 03, 04): every page opened for the first time on a phone, with the network and
// the processor slowed down as Lighthouse does it for "Slow 4G, mid-range phone". The app must be a finished build, and
// the PC quiet: everything else that runs is counted too.
//
//   npm run test:speed                    all of them, each three times, the one in the middle counts
//   npm run test:speed -- "home|item"     only these
import { chromium, devices } from '@playwright/test';
import { BASE, fillCart } from './open.mjs';

const PAGES = [
  { name: 'home', path: '', isArrival: true },
  { name: 'list', path: '/shop', tap: '.list .buy button' },
  { name: 'item', path: '/shop/the-rose-box', isArrival: true, tap: '.bar button:last-of-type' },
  { name: 'cart', path: '/cart', isFull: true, tap: '.cart .line button:last-of-type' },
  { name: 'checkout', path: '/checkout', isFull: true, tap: 'input[type=radio]:not(:checked) + *' },
];
const LIMITS = { shown: 2500, moved: 0.1, reaction: 200, script: 200, photo: 200 };
// 150 ms there and back. A browser slowed down like this adds it once for each request, a real network several times
const SLOW = {
  offline: false,
  latency: 150 * 3.75,
  downloadThroughput: 1.6 * 1024 * 128 * 0.9,
  uploadThroughput: 750 * 128 * 0.9,
};

/** Runs before the page: the browser reports what was largest, what has jumped, and how long a tap took. */
function watch() {
  const seen = { shown: 0, moved: 0, reaction: 0 };
  const on = (type, work, more) =>
    new PerformanceObserver((list) => list.getEntries().forEach(work)).observe({ type, buffered: true, ...more });
  on('largest-contentful-paint', ({ startTime }) => {
    seen.shown = startTime;
  });
  on('layout-shift', ({ value, hadRecentInput }) => {
    if (!hadRecentInput) seen.moved += value;
  });
  on(
    'event',
    ({ interactionId, duration }) => {
      if (interactionId) seen.reaction = Math.max(seen.reaction, duration);
    },
    { durationThreshold: 16 },
  );
  window.seen = seen;
}

async function look(browser, { path, tap, lang, storageState }) {
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    viewport: { width: 390, height: 664 },
    storageState,
  });
  const tab = await context.newPage();
  const phone = await context.newCDPSession(tab);
  await phone.send('Network.enable');
  await phone.send('Network.emulateNetworkConditions', SLOW);
  await phone.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const kinds = new Map();
  const bytes = { Script: 0, Image: 0, Font: 0, Stylesheet: 0 };
  let photo = 0; // the heaviest one
  phone.on('Network.responseReceived', ({ requestId, type }) => kinds.set(requestId, type));
  phone.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const kind = kinds.get(requestId);
    if (kind in bytes) bytes[kind] += encodedDataLength / 1024;
    if (kind === 'Image') photo = Math.max(photo, encodedDataLength / 1024);
  });
  await tab.addInitScript(watch);
  const answer = await tab.goto(`${BASE}/${lang}${path}`, { waitUntil: 'networkidle' });
  if (!answer?.ok()) throw new Error(`/${lang}${path} brings ${answer?.status()}`);
  await tab.waitForTimeout(1000);
  const { shown, moved } = await tab.evaluate(() => window.seen);
  const first = { ...bytes }; // before anything is tapped
  if (tap) await tab.locator(tap).first().tap();
  await tab.waitForTimeout(1000);
  const { reaction } = await tab.evaluate(() => window.seen);
  await context.close();
  return {
    shown,
    moved,
    reaction,
    script: first.Script,
    photo,
    photos: first.Image,
    fonts: first.Font,
    styles: first.Stylesheet,
  };
}

const only = new RegExp(process.argv[2] ?? '');
const pages = PAGES.filter(({ name }) => only.test(name));
if (pages.length === 0) throw new Error(`No page is called ${only}`);
const browser = await chromium.launch({ channel: 'msedge' });
// As most carts are. With more boxes the slab grows when the browser has read the cart (HANDOFF, known gaps)
const full = await fillCart(browser, { most: 2 });
let isSlow = false;
console.log('page          shown   moved  tap     script  photo   photos  fonts   styles');
for (const page of pages) {
  for (const lang of ['en', 'ar']) {
    const tries = [];
    for (let n = 0; n < 3; n++) {
      tries.push(await look(browser, { ...page, lang, storageState: page.isFull ? full : undefined }));
    }
    const middle = (what) => tries.map((one) => one[what]).sort((a, b) => a - b)[1];
    const over = Object.keys(LIMITS).filter(
      (what) => middle(what) > LIMITS[what] && (what !== 'script' || page.isArrival), // NFR-PRF-03 speaks of the pages people arrive on
    );
    isSlow ||= over.length > 0;
    const kb = (what) => `${Math.round(middle(what))} KB`.padEnd(8);
    console.log(
      `${`${page.name} ${lang}`.padEnd(14)}${(middle('shown') / 1000).toFixed(2)} s  ${middle('moved').toFixed(3)}  ${(page.tap ? `${middle('reaction')} ms` : '–').padEnd(8)}${kb('script')}${kb('photo')}${kb('photos')}${kb('fonts')}${kb('styles')}${over.length > 0 ? `TOO MUCH: ${over.join(', ')}` : ''}`,
    );
  }
}
await browser.close();
process.exitCode = isSlow ? 1 : 0;
