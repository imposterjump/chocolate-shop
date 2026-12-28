// Contrast of every text on the moving ground, on glass and on live tiles, measured in rendered pixels.
// Tools such as axe cannot judge text over a moving picture. This hides the letters, takes pictures of what is behind them
// at ten different moments and compares the letters with the 2% that come closest to their own colour. WCAG AA needs 4.5.
//
//   node docs/reference/check-glass.mjs [name filter]      "item|cart" checks only these views
//
// Works today with docs/design/preview.html. Phase 1 moves it to scripts/check-glass.mjs and points VIEWS at real pages.
import { chromium } from '@playwright/test';

const PAGE = new URL('../design/preview.html', import.meta.url).href;
const MOMENTS = [3, 21, 44, 68, 97, 131, 172, 215, 268, 333]; // seconds, the ground is frozen there
const LIMIT = 4.5;
const VIEWS = [
  ...['evening', 'rose', 'garden', 'saffron', 'raspberry', 'pistachio'].map((id) => ({ name: `item ${id}`, hash: `scene=item&id=${id}`, inside: '.item, .top' })),
  ...[0, 1, 2, 3].map((n) => ({ name: `hero ${n}`, hash: `scene=home&feat=${n}`, inside: '.hero, .top' })),
  { name: 'welcome', hash: 'scene=home&pane=first', inside: '.stage, .slab, .top' },
  { name: 'welcome back', hash: 'scene=home&pane=back', inside: '.stage, .slab' },
  { name: 'phone menu', hash: 'scene=home&nav=1', inside: '.nav' },
  ...['evening', 'rose', 'garden', 'saffron'].map((id) => ({ name: `cart ${id}`, hash: `scene=cart&full=1&id=${id}`, inside: '.cart, .top' })),
  { name: 'order', hash: 'scene=order', inside: '.stage, .slab' },
  { name: 'states', hash: 'scene=states', inside: '.stage, .slab' },
  { name: 'live tiles', hash: 'scene=home', inside: '.tile:not(.out)', live: true },
];
const SCREENS = [{ width: 390, height: 664 }, { width: 1440, height: 900 }];
const HIDE = '#app *, #app *::placeholder { color: transparent !important; text-shadow: none !important } #app :is(svg, .ptab, .ptab *) { visibility: hidden !important }';

/** Every visible text inside the given parts, with its place on the page and its colour. */
function texts(inside) {
  return [...document.querySelectorAll('#app *')].flatMap((el) => {
    if (!el.closest(inside) || el.closest('.ptab, .sr, option, .off, [disabled]') || getComputedStyle(el).visibility === 'hidden') return [];
    const list = el.closest('.lines')?.getBoundingClientRect(); // what is scrolled out of the cart cannot be read
    const typed = el.matches('input:not([type=radio], [type=checkbox]), textarea');
    if (!typed && ![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) return [];
    let strength = 1;
    for (let at = el; at; at = at.parentElement) strength *= Number(getComputedStyle(at).opacity);
    const style = getComputedStyle(el, typed && !el.value ? '::placeholder' : undefined);
    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); // turns any css colour into numbers
    canvas.fillStyle = style.color;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    const ink = [r, g, b].map((v) => (a ? Math.min(255, v) : 0));
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = typed ? [el.getBoundingClientRect()] : [...range.getClientRects()];
    const inset = typed ? 12 : 0;
    return rects.filter((r2) => r2.width > 4 && r2.height > 4 && (!list || (r2.top >= list.top && r2.bottom <= list.bottom))).map((r2) => ({ text: (el.value || el.textContent || el.placeholder || '').trim().slice(0, 24), left: r2.left + inset, right: r2.right - inset, top: r2.top + scrollY + inset, bottom: r2.bottom + scrollY - inset, ink, strength: strength * (a / 255), fixed: Boolean(el.closest('.top, .cart, .nav, .buy, .next')) }));
  });
}

/** Compares the letters with the picture behind them. */
async function compare({ data, boxes, left, top }) {
  const light = (rgb) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const img = new Image();
  img.src = `data:image/png;base64,${data}`;
  await img.decode();
  const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return boxes.map((box) => {
    const d = ctx.getImageData(Math.floor(box.x - left), Math.floor(box.y - top), Math.max(1, Math.ceil(box.w)), Math.max(1, Math.ceil(box.h))).data;
    const ratios = [];
    for (let i = 0; i < d.length; i += 4) {
      const back = [d[i], d[i + 1], d[i + 2]];
      const front = box.ink.map((v, n) => v * box.strength + back[n] * (1 - box.strength));
      const [a, b] = [light(front), light(back)];
      ratios.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    ratios.sort((a, b) => a - b);
    return { ratio: ratios[Math.floor(ratios.length * 0.02)], text: box.text };
  });
}

async function measure(page, { view, screen, lang, theme }) {
  await page.setViewportSize(screen);
  await page.goto('about:blank');
  await page.goto(`${PAGE}#${view.hash}${view.hash.includes('pane') ? '' : '&pane=home'}&lang=${lang}&theme=${theme}&bare=1&at=${MOMENTS[0]}`);
  if (view.live) await page.evaluate(() => { for (const tile of document.querySelectorAll('.tile:not(.out)')) tile.classList.add('live'); });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(view.live ? 800 : 250);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  const waiting = await page.evaluate(texts, view.inside);
  const floor = await page.evaluate(() => document.querySelector('.buy, .cart .next')?.getBoundingClientRect().top ?? innerHeight); // a bar at the bottom covers what lies under it
  await page.addStyleTag({ content: HIDE });
  let worst = { ratio: 99 };
  let count = 0;
  while (waiting.length) {
    // scroll to the first text that was not measured yet and take everything that is visible there
    const at = await page.evaluate((y) => { scrollTo(0, y); return scrollY; }, waiting[0].fixed ? 0 : Math.max(0, waiting[0].top - 90));
    const boxes = [];
    for (const t of [...waiting]) {
      const y = t.fixed ? t.top : t.top - at;
      if (y < 0 || y + (t.bottom - t.top) > (t.fixed ? screen.height : floor)) { if (t === waiting[0]) waiting.shift(); continue; }
      waiting.splice(waiting.indexOf(t), 1);
      if (t.left >= 0 && t.right <= screen.width) boxes.push({ ...t, x: t.left, y, w: t.right - t.left, h: t.bottom - t.top });
    }
    if (!boxes.length) continue;
    count += boxes.length;
    const left = Math.floor(Math.min(...boxes.map((b) => b.x)));
    const top = Math.floor(Math.min(...boxes.map((b) => b.y)));
    const clip = { x: left, y: top, width: Math.min(screen.width, Math.ceil(Math.max(...boxes.map((b) => b.x + b.w))) + 1) - left, height: Math.min(screen.height, Math.ceil(Math.max(...boxes.map((b) => b.y + b.h))) + 1) - top };
    for (const moment of MOMENTS) {
      await page.evaluate((s) => { S.at = s; Ground.fresh(); return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); }, moment);
      const data = (await page.screenshot({ type: 'png', clip })).toString('base64');
      for (const r of await page.evaluate(compare, { data, boxes, left, top })) if (r.ratio < worst.ratio) worst = { ...r, moment };
    }
  }
  return { name: view.name, where: `${screen.width} ${lang} ${theme}`, count, ...worst };
}

const only = process.argv[2] && new RegExp(process.argv[2]);
const jobs = VIEWS.filter((v) => !only || only.test(v.name)).flatMap((view) => SCREENS.flatMap((screen) => ['en', 'ar'].flatMap((lang) => ['light', 'dark'].map((theme) => ({ view, screen, lang, theme })))));
const results = [];
const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge', args: ['--ignore-gpu-blocklist'] });
await Promise.all(Array.from({ length: 6 }, async () => {
  const page = await browser.newPage();
  for (let job = jobs.pop(); job; job = jobs.pop()) results.push(await measure(page, job));
}));
await browser.close();

results.sort((a, b) => a.ratio - b.ratio);
for (const r of results.slice(0, 8)) console.log(r.ratio.toFixed(2).padStart(6), r.name.padEnd(14), r.where.padEnd(14), `"${r.text}" at ${r.moment} s`);
for (const theme of ['light', 'dark']) console.log(`lowest in ${theme} mode: ${Math.min(...results.filter((r) => r.where.endsWith(theme)).map((r) => r.ratio)).toFixed(2)}`);
const failed = results.filter((r) => r.ratio < LIMIT);
console.log(`${results.length} views, ${results.reduce((n, r) => n + r.count, 0)} texts at ${MOMENTS.length} moments, ${failed.length} views below ${LIMIT}`);
process.exitCode = failed.length ? 1 : 0;
