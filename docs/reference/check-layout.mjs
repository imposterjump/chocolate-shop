// Looks at every page in every size, language and theme and reports what a person would complain about:
// sideways scrolling, script errors, missing texts, text that is cut off, targets under 44 px, text under 14 px,
// and contrast below 4.5 on paper. Text on the moving stage is measured by check-glass.mjs instead.
// On phones, where most customers are, also: the main action is on the first screen and in reach of the thumb, the first
// question of an item is visible, the header leaves and returns, and no bar hides the end of a page.
//
//   node docs/reference/check-layout.mjs [page filter]      "item|cart" checks only these pages
//
// Works today with docs/design/preview.html. Phase 1 moves it to scripts/check-layout.mjs, points PAGES at real addresses
// and removes the parts that only the preview needs (marked "preview").
import { chromium } from '@playwright/test';

const PAGE = new URL('../design/preview.html', import.meta.url).href;
const PAGES = [
  'home&pane=home', 'home&nav=1', 'about&nav=1', 'home&pane=first', 'home&pane=back', 'item&id=evening', 'item&id=pistachio', 'item&id=rose&gift=1',
  'cart', 'cart&full=1', 'cart&pane=empty', 'checkout', 'checkout&full=1&gift=1', 'pay', 'order', 'order&pane=prep', 'account', 'about', 'find', 'lost', 'states',
  'login', 'dashboard', 'dashboard&table=1', 'orders', 'orders&pane=open', 'clients', 'stock', 'items', 'editor', 'codes', 'settings',
];
// Phones: what a browser really shows while its own bars are visible, not the size of the glass
const PHONES = [[320, 480], [360, 600], [390, 664], [430, 740]];
const SCREENS = [...PHONES, [844, 340], [820, 1106], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
const BOTH_THEMES = [390, 1440]; // the other sizes are checked in light mode only
/** What has to be visible on a phone before anybody scrolls. The first one is the main action, the others count from 360 px on. */
const FIRST = {
  'home&pane=first': ['[data-set=guest]', '.choice .btn'], 'home&pane=home': ['#hb', '.hero .word.on h2', '.shelf .amt', '.pause'], 'home&pane=back': ['.side-slab .btn', '.side-slab .link'],
  'item&id=evening': ['.buy .btn', '.sizes .opt'], 'item&id=pistachio': ['.buy .btn', '.sizes .opt'], cart: ['.cart .next .btn', '.cart .next .price', '.cl'], 'cart&full=1': ['.cart .next .btn', '.cl:nth-child(-n+4) h3'], checkout: ['.side .next .btn', '.side .next .price', '.look summary'], pay: ['.payp .next .btn', '.payp .next .price', '.payp .f:first-child input'],
  'home&nav=1': ['.nav a', '.nav button'], 'about&nav=1': ['.nav a', '.nav button'],
};
const LANGUAGES = ['en', 'ar'];
const KNOWN = [/^cut off: \.sr/, /in \.ptab/]; // hidden "AED" label, the name on the plaque is part of its picture

/** Runs inside the page and returns a list of findings. */
function inspect() {
  const found = [];
  const root = document.getElementById('app') ?? document.body;
  const all = [...root.querySelectorAll('*')];
  const style = (el) => getComputedStyle(el);
  const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).trim()} in .${String(el.parentElement.className.baseVal ?? el.parentElement.className).trim()}`;
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && style(el).visibility !== 'hidden';
  };
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
  const texts = all.filter((el) => hasText(el) && visible(el) && !el.closest('.sr, option'));

  const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (extra > 0) found.push(`sideways scrolling: ${extra} px`);
  if (/undefined|NaN|\[object/.test(root.innerHTML)) found.push('missing text');

  for (const el of texts) if (Number.parseFloat(style(el).fontSize) < 13.9) found.push(`text under 14 px: ${name(el)}`);

  // An invisible ::after may enlarge the area that can be pressed
  for (const el of root.querySelectorAll('button, a, select, input:not([type=radio], [type=checkbox], [type=hidden])')) {
    if (!visible(el) || el.closest('h3, .sr, .plot')) continue; // name links cover their whole tile, chart bars have a table
    const after = getComputedStyle(el, '::after');
    const larger = after.content !== 'none' && after.position === 'absolute' ? Math.max(0, -Number.parseFloat(after.top)) * 2 : 0;
    const height = el.getBoundingClientRect().height + larger;
    if (height < 43.5) found.push(`target of ${Math.round(height)} px: ${name(el)}`);
  }

  for (const el of root.querySelectorAll('.btn, .cell, h1, h2, h3, .opt span')) {
    if (!visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const tooHigh = el.matches('.btn, .cell') && text.height > box.height + 1;
    if (!el.matches('.price, .sr') && !el.querySelector('.sr') && (text.width > box.width + 1 || tooHigh)) found.push(`cut off: ${name(el)}`);
  }

  // Contrast on paper: walk up to the first solid background and mix everything on the way
  const parse = (css) => {
    const n = css.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const [r, g, b, a = 1] = css.startsWith('color(srgb') ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3]] : n;
    return [r, g, b, a];
  };
  const mix = (top, below) => [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1);
  const light = ([r, g, b]) => {
    const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  let lowest = 99;
  let measured = 0;
  for (const el of texts) {
    if (el.closest('.stage, .slab, .top.on, .tile.live, .tile.np, .out, .off, [disabled], select')) continue;
    const layers = [];
    let strength = 1;
    for (let at = el; at; at = at.parentElement) {
      strength *= Number(style(at).opacity);
      const colour = parse(style(at).backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] === 1) break;
    }
    const back = layers.reduceRight((below, layer) => mix(layer, below), [255, 255, 255, 1]);
    const ink = parse(style(el).color);
    const front = mix([ink[0], ink[1], ink[2], ink[3] * strength], back);
    const [a, b] = [light(front), light(back)];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    measured++;
    lowest = Math.min(lowest, ratio);
    if (ratio < 4.5) found.push(`contrast ${ratio.toFixed(2)}: ${name(el)}`);
  }
  return { found: [...new Set(found)], lowest, measured };
}

/** Runs inside the page on phones only. */
async function inspectPhone({ selectors, moving }) {
  const found = [];
  const box = (el) => el.getBoundingClientRect();
  const pause = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 60)));
  const bar = document.querySelector('.buy, .cart .next, .side .next, .payp .next');
  const floor = () => (bar ? box(bar).top : innerHeight);
  selectors.slice(0, innerWidth < 360 ? 1 : 9).forEach((selector, n) => {
    const all = [...document.querySelectorAll(selector)].filter((el) => box(el).width > 0);
    if (!all.length) found.push(`first screen: ${selector} is missing`);
    for (const el of all) {
      const { top, bottom } = box(el);
      if (top < 0 || bottom > (bar && !bar.contains(el) ? floor() : innerHeight) + 1) found.push(`first screen: ${selector} is not visible`);
      if (n === 0 && el.matches('.btn') && (top + bottom) / 2 < innerHeight / 2) found.push(`first screen: ${selector} is out of reach of the thumb`);
    }
  });
  for (const el of document.querySelectorAll('input:not([type=radio], [type=checkbox], [type=hidden]), textarea, select')) {
    if (box(el).width > 0 && Number.parseFloat(getComputedStyle(el).fontSize) < 16) found.push('field under 16 px: iPhones zoom into it');
  }
  const words = document.querySelector('.hero .say');
  const piece = document.querySelector('.hero > .piece');
  if (words && box(words).bottom > box(piece).top + box(piece).height * 0.2) found.push('hero: the words touch the chocolate');
  const header = document.querySelector('header.top');
  if (moving && !document.querySelector('.cart, .nav') && document.documentElement.scrollHeight > innerHeight + 500) {
    scrollTo(0, 420);
    await pause();
    await new Promise((done) => setTimeout(done, 450));
    if (box(header).bottom > 1) found.push('header: does not leave while reading on');
    scrollTo(0, 330);
    await new Promise((done) => setTimeout(done, 500));
    if (box(header).top < -1) found.push('header: does not come back');
  }
  scrollTo(0, 99999);
  await pause();
  const last = [...document.querySelectorAll('footer a, footer button')].at(-1);
  const fixed = document.querySelector('.side .next, .payp .next');
  if (last && box(last).bottom > (fixed ? box(fixed).top : innerHeight) + 1) found.push('end of the page: hidden behind the bar');
  scrollTo(0, 0);
  return [...new Set(found)];
}

const only = process.argv[2] && new RegExp(process.argv[2]);
const jobs = PAGES.filter((p) => !only || only.test(p)).flatMap((page) =>
  LANGUAGES.flatMap((lang) =>
    SCREENS.flatMap(([width, height]) => (BOTH_THEMES.includes(width) ? ['light', 'dark'] : ['light']).map((theme) => ({ page, lang, width, height, theme }))),
  ),
);
const total = jobs.length;
const findings = new Map();
let lowest = 99;
let measured = 0;

const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge', args: ['--ignore-gpu-blocklist'] });
await Promise.all(Array.from({ length: 8 }, async () => {
  const tab = await browser.newPage({ hasTouch: true });
  let errors = [];
  tab.on('pageerror', (e) => errors.push(e.message));
  tab.on('console', (m) => m.type() === 'error' && !/font|net::|gstatic|googleapis/i.test(m.text()) && errors.push(m.text())); // preview: fonts come from the internet
  for (let job = jobs.pop(); job; job = jobs.pop()) {
    errors = [];
    await tab.setViewportSize({ width: job.width, height: job.height });
    await tab.goto('about:blank');
    await tab.goto(`${PAGE}#scene=${job.page}${job.page.includes('pane') ? '' : '&pane=home'}&lang=${job.lang}&theme=${job.theme}&bare=1&at=20`, { waitUntil: 'domcontentloaded' });
    await tab.waitForTimeout(100);
    await tab.evaluate(() => { for (const a of document.getAnimations()) if (a.effect.getTiming().iterations !== Infinity) a.finish(); }); // the cart slides in
    const result = await tab.evaluate(inspect);
    lowest = Math.min(lowest, result.lowest);
    measured += result.measured;
    const phone = job.width < 500 && FIRST[job.page] ? await tab.evaluate(inspectPhone, { selectors: FIRST[job.page], moving: job.width === 390 && job.theme === 'light' }) : [];
    for (const text of [...result.found, ...phone, ...errors.map((e) => `script error: ${e}`)]) {
      if (KNOWN.some((k) => k.test(text))) continue;
      findings.set(text, [...(findings.get(text) ?? []), `${job.page} ${job.lang} ${job.width} ${job.theme}`]);
    }
  }
}));
await browser.close();

console.log(`${total} pages, ${measured} texts on paper, lowest contrast ${lowest.toFixed(2)}`);
for (const [text, where] of findings) console.log(`- ${text}\n    ${where.slice(0, 3).join(' | ')}${where.length > 3 ? ` and ${where.length - 3} more` : ''}`);
if (!findings.size) console.log('Nothing found.');
process.exitCode = findings.size ? 1 : 0;
