// Opens the pages of pages.mjs in a browser, as a customer, with a full cart, or as the team
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import { PAGES } from './pages.mjs';

/** @typedef {import('./pages.mjs').Page} Page */

export const BASE = process.env.APP_URL ?? 'http://localhost:3000';

const TSX = ['--env-file-if-exists=.env', '--conditions=react-server', '--import', 'tsx'];
/** @type {Promise<Record<string, string>> | undefined} */
let samples;
/** The secrets of the sample orders, asked once. */
function secrets() {
  samples ??= promisify(execFile)(process.execPath, [...TSX, 'scripts/sample-order.ts']).then(({ stdout }) =>
    JSON.parse(stdout),
  );
  return samples;
}

/**
 * Opens one of them, with the liquid frozen at second 20, and waits until it stands still.
 * @param {import('@playwright/test').Page} tab
 * @param {Pick<Page, 'path' | 'status' | 'press' | 'shows' | 'orders' | 'isOmar'>} page
 * @param {{ lang?: string; theme: 'light' | 'dark' }} how
 */
export async function open(tab, { path, status = 200, press, shows, orders = [], isOmar }, { lang, theme }) {
  // As a visitor chooses it, the shop does not ask the device
  const choice = await tab.addInitScript((mode) => localStorage.setItem('theme', mode), theme);
  if (isOmar || orders.length > 0) await secrets(); // one of them is his
  const known = await Promise.all(orders.map(async (name) => (await secrets())[name] ?? 'missing'));
  await tab.context().addCookies([{ name: 'orders', value: known.join('.'), url: BASE }]);
  const secret = /\[(.+)\]/.exec(path)?.[1];
  const place = secret ? path.replace(`[${secret}]`, (await secrets())[secret] ?? 'missing') : path;
  const address = `${BASE}/${lang}${place}${place.includes('?') ? '&' : '?'}at=20`;
  const answer = await tab.goto(address, { waitUntil: press ? 'networkidle' : 'load' }); // a press needs a page that already listens
  // Otherwise "not found" or the sign-in would be measured instead, and nobody would notice
  if (answer?.status() !== status || answer.request().redirectedFrom()) {
    throw new Error(`${address} brings ${answer?.url()} with ${answer?.status()}, expected was ${status}`);
  }
  await tab.waitForFunction(() => {
    const stages = [...document.querySelectorAll('.stage:has(img) > canvas')];
    const isThere = document.title && document.querySelector('h1'); // some pages are built in the browser
    return isThere && document.fonts.status === 'loaded' && stages.every((canvas) => 'painted' in canvas.dataset);
  });
  // Nothing turns on a frozen page, so the button that stops the boxes is hidden there. It has to be measured too
  await tab.addStyleTag({ content: '.pause { display: grid !important }' });
  for (const part of [press ?? []].flat()) await tab.locator(part).first().click();
  if (shows) await tab.locator(shows).first().waitFor();
  await tab.evaluate(settled);
  await choice.dispose();
}

/** Runs inside the page: everything that moves once has arrived. What follows scrolling never does. */
export const settled = () =>
  Promise.all(
    document
      .getAnimations()
      .filter(({ timeline }) => timeline === document.timeline)
      .filter(({ effect }) => effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
      .map(({ finished }) => finished.catch(() => {})),
  ).then(() => undefined);

/** The owner from .env, for the pages that only the team sees. */
async function signIn(browser) {
  const { request } = await browser.newContext();
  const data = { email: process.env.OWNER_EMAIL, password: process.env.OWNER_PASSWORD };
  const answer = await request.post(`${BASE}/api/auth/sign-in/email`, { data, headers: { origin: BASE } });
  if (!answer.ok()) throw new Error(`The owner could not sign in, the answer was ${answer.status()}`);
  return request.storageState();
}

/** Puts one box of every chocolate into the cart, or of the first `most`, and keeps what the browser has then. */
export async function fillCart(browser, { isOmar = false, most = Infinity } = {}) {
  const context = await browser.newContext({ reducedMotion: 'reduce' }); // the way to the cart takes no second
  if (isOmar) await context.request.post(`${BASE}/api/auth/sign-in/demo`, { data: {}, headers: { origin: BASE } });
  const tab = await context.newPage();
  await tab.goto(`${BASE}/en/shop`, { waitUntil: 'networkidle' });
  for (const row of (await tab.locator('.list .buy').all()).slice(0, most)) await row.locator('button').last().click(); // "Add"
  const state = await context.storageState();
  await context.close();
  return state;
}

/**
 * Does the same work on every page, in every size, language and mode, six at the same time. Whoever starts the tool can
 * name the pages: npm run test:layout -- "item|menu"
 */
export async function onEveryPage(work, { pages = PAGES, screens, options }) {
  const only = new RegExp(process.argv[2] ?? '');
  const jobs = pages
    .filter(({ name }) => only.test(name))
    .flatMap((page) => screens.map((screen) => ({ page, ...screen })))
    .filter(({ page, width }) => width < 901 || !page.phone)
    .flatMap((job) => ['en', 'ar'].map((lang) => ({ ...job, lang })))
    .flatMap((job) => (job.themes ?? ['light', 'dark']).map((theme) => ({ ...job, theme })));
  if (jobs.length === 0) throw new Error(`No page is called ${only}`);

  const browser = await chromium.launch({ channel: 'msedge' });
  const team = jobs.some(({ page }) => page.isTeam) ? await signIn(browser) : undefined;
  const full = jobs.some(({ page }) => page.isFull) ? await fillCart(browser) : undefined;
  const omar = jobs.some(({ page }) => page.isOmar) ? await fillCart(browser, { isOmar: true }) : undefined;
  const waiting = [...jobs];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      const customer = await browser.newPage(options);
      const owner = await browser.newPage({ ...options, storageState: team });
      const buyer = await browser.newPage({ ...options, storageState: full });
      const known = await browser.newPage({ ...options, storageState: omar });
      for (let job = waiting.shift(); job; job = waiting.shift()) {
        const { page, width, height, lang, theme } = job;
        const tab = page.isTeam ? owner : page.isOmar ? known : page.isFull ? buyer : customer;
        try {
          await tab.setViewportSize({ width, height });
          await work(tab, job);
        } catch (cause) {
          throw new Error(`"${page.name}" ${lang} ${width} ${theme} could not be looked at`, { cause });
        }
      }
    }),
  );
  await browser.close();
  return jobs.length;
}
