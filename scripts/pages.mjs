// Every page of the app, for shots, check-layout, check-glass and the accessibility test. Whoever builds a page adds it.
//   status  what the server answers, if it is not 200
//   press   what is pressed after the page has opened, one after the other
//   shows   what has to be there after it: some parts are loaded only when they are needed
//   phone   exists only on phones
//   wanted  the errors that belong to the page. Every other one in the console is a finding
//   isTeam  only the team sees it: the owner from .env signs in
//   isFull  opened by somebody who has put every chocolate into the cart
//   isOmar  the same, and signed in as the sample customer
//   path    [name] is the secret of an order, see sample-order.ts
//   order   opened by the browser that has placed this one
//   isNew   opened by somebody who was never here before
//   first   what a phone shows before anybody scrolls ("Visible at once" in PAGES.md), the main action first
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';

/** @typedef {{ name: string; path: string; status?: number; press?: string | string[]; shows?: string; phone?: boolean; wanted?: RegExp; isTeam?: boolean; isFull?: boolean; isOmar?: boolean; order?: string; isNew?: boolean; first?: string[] }} Page */

export const BASE = process.env.APP_URL ?? 'http://localhost:3000';

const BOXES = ['.shelf .btn', '.word[data-on] h2', '.word[data-on] p', '.piece', '.shelf > p', '.turns a'];
const slab = (title) => ['.slab .btn[data-kind=main]', '.piece', `.slab ${title}`, `.slab ${title} + p`, '.slab .btn'];
const WELCOME = slab('h2');
const ITEM = ['.bar .btn', '.piece', 'h1', 'h1 + p', '.option', 'div:has(> .option) + p'];
const MENU = { press: '.menu-button', shows: '.menu', phone: true, first: ['.menu a', '.menu button', '.menu label'] };

const CHECKOUT = { path: '/checkout', isFull: true };
const ACCOUNT = { path: '/account', isOmar: true };
const CHANGE = 'section:last-child p:last-child .text-link';
const GIFT = '.option:has([type=checkbox])';

/** @type {Page[]} */
export const PAGES = [
  { name: 'home', path: '', first: BOXES },
  { name: 'welcome', path: '', isNew: true, first: WELCOME },
  { name: 'sign-in', path: '/sign-in', first: WELCOME },
  { name: 'sign-in-back', path: '/sign-in?error=access_denied', first: WELCOME },
  { name: 'list', path: '/shop', first: ['.list > li:first-child .buy button', 'h1', '.list-head p', '.list h2'] },
  {
    name: 'list-cart',
    path: '/shop',
    isFull: true,
    shows: '.total small',
    first: ['.bar .btn', '.bar .total', 'h1', '.list > li:nth-child(-n+2) .buy button', '.list h2'],
  },
  { name: 'item', path: '/shop/the-rose-box', first: ITEM },
  { name: 'item-rare', path: '/shop/raspberry-and-rose', first: ITEM },
  { name: 'item-gift', path: '/shop/the-evening-box', press: 'summary', shows: '.plaque' },
  { name: 'item-gone', path: '/shop/nothing', status: 404 },
  { name: 'cart-empty', path: '/cart', shows: '.none', first: ['.none .btn', '.piece', 'h1'] },
  {
    name: 'cart',
    path: '/cart',
    isFull: true,
    shows: '.total small',
    first: ['.bar .btn', 'h1', '.way', '.line:nth-child(-n+4)', '.total'],
  },
  {
    name: 'checkout',
    path: '/checkout',
    isFull: true,
    shows: '.total small',
    first: ['.order .btn', 'h1', '.look summary', '.option-cells', '.total'],
  },
  { name: 'checkout-wrong', ...CHECKOUT, press: [GIFT, '[type=submit]'], shows: '[aria-invalid]' },
  {
    name: 'checkout-pickup',
    ...CHECKOUT,
    press: ['.option:has([name=way]) >> nth=1', '[type=submit]'],
    shows: '[data-wrong]',
  },
  { name: 'checkout-code', ...CHECKOUT, press: '.sums .text-link', shows: '.sums .input' },
  { name: 'calendar', ...CHECKOUT, press: ['.option:has([name=when]) >> nth=1', 'button.cell'], shows: '.calendar' },
  {
    name: 'pay',
    path: '/checkout/pay/[waiting]',
    first: ['.bar .btn', 'h1', '.demo', '.card > :first-child', '.bar .total'],
  },
  { name: 'order', path: '/orders/[placed]', first: ['.slab h1', '.slab h1 + p', '.piece', '.steps li'] },
  {
    name: 'order-waiting',
    path: '/orders/[waiting]',
    first: ['.slab .btn', '.slab h1', '.slab h1 + p', '.piece'],
  },
  { name: 'order-late', path: '/orders/[late]', first: ['.slab .text-link', '.slab h1', '.piece', '.steps li'] },
  { name: 'order-moved', path: '/orders/[moved]', first: ['.slab h1', '.slab h1 + p', '.piece', '.steps li'] },
  { name: 'order-pickup', path: '/orders/[ready]', first: ['.slab h1', '.slab h1 + p', '.piece', '.steps li'] },
  { name: 'order-delivered', path: '/orders/[delivered]' },
  { name: 'order-cancelled', path: '/orders/[cancelled]', first: ['.slab h1', '.slab h1 + p', '.piece'] },
  { name: 'order-cancel', path: '/orders/[placed]', press: '.ordered button.text-link', shows: '.dialog' },
  { name: 'receipt', path: '/orders/[placed]?print=1' },
  { name: 'order-gone', path: '/orders/nothing', status: 404, first: ['main .btn'] },
  { name: 'home-running', path: '', order: 'ready', first: ['.slab .btn', '.slab h2', '.slab h2 + p', '.piece'] },
  { name: 'home-back', path: '', order: 'delivered', first: ['.slab .btn', '.slab h2', '.slab h2 + p', '.piece'] },
  { name: 'account', ...ACCOUNT, first: ['h1', '.current:first-of-type h2', '.current:first-of-type .btn'] },
  { name: 'account-change', ...ACCOUNT, press: CHANGE, shows: '.account form' },
  { name: 'account-delete', ...ACCOUNT, press: `${CHANGE} >> nth=2`, shows: '.dialog' },
  {
    name: 'checkout-known',
    path: '/checkout',
    isOmar: true,
    shows: '.total small',
    first: ['.order .btn', 'h1', '.option-cells', '.total'],
  },
  { name: 'find', path: '/track', first: ['main .btn', 'h1', 'main .input'] },
  { name: 'find-none', path: '/track', press: 'main .btn', shows: '[role=alert]:not(:empty)' },
  { name: 'about', path: '/about' },
  { name: 'refunds', path: '/refunds' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'menu', path: '', ...MENU },
  { name: 'menu-on-paper', path: '/nothing', status: 404, ...MENU },
  { name: 'not-found', path: '/nothing', status: 404, first: ['main .btn'] },
  { name: 'error', path: '/style?crash=1', status: 500, wanted: /React error #441/, first: ['main .btn'] },
  { name: 'parts', path: '/style', wanted: /products\/none/ },
  { name: 'stage', path: '/style/stage', first: slab('h1') },
  { name: 'stage-menu', path: '/style/stage', ...MENU },
  { name: 'admin-login', path: '/admin/login', first: ['.btn', '.input'] },
  { name: 'admin-forgot', path: '/admin/forgot', first: ['.btn', '.input'] },
  { name: 'admin-reset', path: '/admin/reset?token=old', first: ['.btn', '.input'] },
  { name: 'dashboard', path: '/admin', isTeam: true, first: ['.figures dd', 'h1', 'section:has(.attention) h2'] },
  { name: 'dashboard-long', path: '/admin?days=90', isTeam: true },
  {
    name: 'dashboard-table',
    path: '/admin',
    isTeam: true,
    press: 'section button.text-link',
    shows: 'section:has(button) .rows',
  },
  { name: 'items', path: '/admin/items', isTeam: true, first: ['tbody tr:first-child a'] },
  { name: 'editor', path: '/admin/items', isTeam: true, press: 'tbody a', shows: '.fields' },
  { name: 'orders', path: '/admin/orders', isTeam: true, first: ['tbody tr:first-child a', '.tabs a'] },
  { name: 'one-order', path: '/admin/orders/[desk]', isTeam: true, first: ['.details .bar .btn', 'h1'] },
  {
    name: 'prepare',
    path: '/admin/orders/prepare',
    isTeam: true,
    first: ['h1', 'section:first-of-type tr:first-child td'],
  },
  { name: 'slip', path: '/admin/orders/[desk]?print=1', isTeam: true, first: ['h1'] },
  { name: 'clients', path: '/admin/clients', isTeam: true, first: ['tbody tr:first-child a'] },
  { name: 'client', path: '/admin/clients/[client]', isTeam: true, first: ['h1', 'tbody tr:first-child a'] },
  { name: 'codes', path: '/admin/codes', isTeam: true, first: ['tbody tr:first-child a'] },
  { name: 'code', path: '/admin/codes', isTeam: true, press: 'tbody a', shows: '.fields' },
  { name: 'code-new', path: '/admin/codes/new', isTeam: true, first: ['[name=code]'] },
  { name: 'settings', path: '/admin/settings', isTeam: true, first: ['.sheet > div > .switch'] },
  {
    name: 'settings-open',
    path: '/admin/settings',
    isTeam: true,
    press: ['summary >> nth=0', 'summary >> nth=3', 'summary >> nth=8'],
    shows: '[name="extras.1.nameEn"]',
  },
  {
    name: 'settings-team',
    path: '/admin/settings',
    isTeam: true,
    press: ['form + .sheet summary >> nth=0', 'form + .sheet [aria-expanded]', 'form + .sheet [type=submit]'],
    shows: 'form + .sheet [aria-invalid]',
  },
  { name: 'stock', path: '/admin/stock', isTeam: true, first: ['.stock > :first-child .input'] },
  { name: 'admin', path: '/style/admin' },
  {
    name: 'admin-unsaved',
    path: '/style/admin',
    press: '.sheet-head .btn',
    shows: '.bar',
    first: ['.bar .btn[type=submit]'],
  },
];

const TSX = ['--env-file-if-exists=.env', '--conditions=react-server', '--import', 'tsx'];
/** @type {Promise<Record<string, string>> | undefined} */
let orders;
/** The secrets of the sample orders, asked once. */
function secrets() {
  orders ??= promisify(execFile)(process.execPath, [...TSX, 'scripts/sample-order.ts']).then(({ stdout }) =>
    JSON.parse(stdout),
  );
  return orders;
}

/**
 * Opens one of them, with the liquid frozen at second 20, and waits until it stands still.
 * @param {import('@playwright/test').Page} tab
 * @param {Pick<Page, 'path' | 'status' | 'press' | 'shows' | 'order' | 'isNew' | 'isOmar'>} page
 * @param {{ lang?: string; theme: 'light' | 'dark' }} how
 */
export async function open(tab, { path, status = 200, press, shows, order, isNew, isOmar }, { lang, theme }) {
  // As a visitor chooses it, the shop does not ask the device
  const choice = await tab.addInitScript((mode) => localStorage.setItem('theme', mode), theme);
  const cookie = { name: 'last_order', url: BASE };
  if (order) await tab.context().addCookies([{ ...cookie, value: (await secrets())[order] ?? 'missing' }]);
  else await tab.context().clearCookies({ name: cookie.name });
  if (isOmar) await secrets(); // one of them is his
  await tab.context().clearCookies({ name: 'greeted' });
  if (isNew) await tab.context().clearCookies({ name: 'entry' });
  else await tab.context().addCookies([{ name: 'entry', value: '1', url: BASE }]);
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

/** Puts one box of every chocolate into the cart, and keeps what the browser has then. */
export async function fillCart(browser, isOmar = false) {
  const context = await browser.newContext({ reducedMotion: 'reduce' }); // the way to the cart takes no second
  if (isOmar) await context.request.post(`${BASE}/api/auth/sign-in/demo`, { data: {}, headers: { origin: BASE } });
  const tab = await context.newPage();
  await tab.goto(`${BASE}/en/shop`, { waitUntil: 'networkidle' });
  for (const add of await tab.locator('.list .buy > button').all()) await add.click();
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
  const omar = jobs.some(({ page }) => page.isOmar) ? await fillCart(browser, true) : undefined;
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
