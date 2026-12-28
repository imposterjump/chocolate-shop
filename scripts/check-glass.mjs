// Contrast of every text on the moving ground, on glass and in the header, measured in rendered pixels. Tools such as
// axe cannot judge text over a moving picture. This hides the letters, takes pictures of what is behind them at ten
// different moments and compares the letters with the 2% that come closest to their own colour. WCAG AA needs 4.5.
// The app must be running, not in production: only there the liquid can be frozen.
//
//   npm run test:glass                 all views
//   npm run test:glass -- "item|menu"  only these
import { onEveryPage, open, PAGES, settled } from './pages.mjs';

const MOMENTS = [3, 21, 44, 68, 97, 131, 172, 215, 268, 333]; // seconds
const LIMIT = 4.5;
const SCREENS = [
  { width: 390, height: 664 },
  { width: 1440, height: 900 },
];
// All pages, and what differs only by its ground: the other boxes and chocolates
const VIEWS = [
  ...PAGES,
  ...[2, 3, 4].map((n) => ({
    name: `home, box ${n}`,
    path: '',
    press: `.turns a:nth-child(${n})`,
    shows: `.word[data-on]:nth-child(${n})`,
  })),
  ...['the-evening-box', 'the-garden-box', 'the-saffron-box', 'pistachio-and-orange-blossom'].map((slug) => ({
    name: `item ${slug}`,
    path: `/shop/${slug}`,
  })),
];
const INSIDE = '.stage, .slab, .header, .menu';

/** Runs inside the page: every text in these parts that can be seen right now, its place and its colour. */
function textsIn(inside) {
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  const canBeSeen = (el, { left, right, top, bottom }) => {
    if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) return false;
    const inFront = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return inFront !== null && (el.contains(inFront) || inFront.contains(el));
  };
  return [...document.querySelectorAll('body *')].flatMap((el) => {
    if (!el.closest(inside) || el.closest('.sr-only, option, :disabled, [aria-disabled="true"], :has(> :disabled)'))
      return [];
    if (getComputedStyle(el).visibility === 'hidden') return [];

    let strength = 1;
    for (let at = el; at; at = at.parentElement) strength *= Number(getComputedStyle(at).opacity);
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = getComputedStyle(el).color; // turns any colour of CSS into numbers
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;

    const words = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    const range = document.createRange();
    return words
      .flatMap((node) => {
        range.selectNodeContents(node);
        return [...range.getClientRects()];
      })
      .filter((box) => box.width > 4 && box.height > 4 && canBeSeen(el, box))
      .map(({ x, y, width, height }) => ({
        text: el.textContent.trim().slice(0, 24),
        box: { x, y, width, height },
        ink: [r, g, b],
        strength: strength * (a / 255),
      }));
  });
}

/** Runs inside the page: compares the letters with the picture behind them. */
async function compare({ picture, texts, clip }) {
  const light = (colour) => {
    const [r, g, b] = colour.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const img = new Image();
  img.src = `data:image/png;base64,${picture}`;
  await img.decode();
  const paper = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true });
  paper.drawImage(img, 0, 0);
  return texts.map(({ text, box, ink, strength }) => {
    const [x, y] = [Math.floor(box.x - clip.x), Math.floor(box.y - clip.y)];
    const { data } = paper.getImageData(x, y, Math.ceil(box.width), Math.ceil(box.height));
    const ratios = [];
    for (let i = 0; i < data.length; i += 4) {
      const back = [data[i], data[i + 1], data[i + 2]];
      const front = ink.map((v, n) => v * strength + back[n] * (1 - strength));
      const [a, b] = [light(front), light(back)];
      ratios.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    ratios.sort((a, b) => a - b);
    return { ratio: ratios[Math.floor(ratios.length * 0.02)], text };
  });
}

/** Runs inside the page: how far one can scroll and still see the stage. */
const endOfStage = () => {
  const { bottom } = document.querySelector('.stage').getBoundingClientRect();
  return Math.floor(Math.max(0, Math.min(bottom - 80, document.documentElement.scrollHeight - innerHeight)));
};

/** Runs inside the page. One step back up brings the header of a phone back. */
async function scrollThere(y) {
  scrollTo(0, y + 20);
  await new Promise(requestAnimationFrame);
  scrollTo(0, y);
  await new Promise((done) => setTimeout(done, 500));
}

/** Runs inside the page. */
const freeze = (second) => {
  document.documentElement.dataset.at = second;
  return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};

const results = [];

async function measure(tab, { page, width: wide, height: high, lang, theme }) {
  await open(tab, page, { lang, theme });
  if ((await tab.locator('.stage').count()) === 0) return; // on paper check-layout.mjs measures
  await tab.addStyleTag({
    content: `[data-blank] body * { color: transparent !important }
      [data-blank] svg { visibility: hidden !important }`,
  });
  const hideLetters = (hide) =>
    tab.evaluate((hide) => document.documentElement.toggleAttribute('data-blank', hide), hide);
  let worst = { ratio: 99 };
  let count = 0;
  const end = await tab.evaluate(endOfStage);
  for (let y = 0; y < end + high / 2; y += high / 2) {
    await tab.evaluate(scrollThere, Math.min(y, end));
    await tab.evaluate(settled);
    const texts = await tab.evaluate(textsIn, INSIDE);
    count += texts.length;

    const edge = (side) => texts.map(({ box }) => side(box));
    const x = Math.floor(Math.min(...edge((box) => box.x)));
    const top = Math.floor(Math.min(...edge((box) => box.y)));
    const width = Math.min(wide, Math.ceil(Math.max(...edge((box) => box.x + box.width))) + 1) - x;
    const height = Math.min(high, Math.ceil(Math.max(...edge((box) => box.y + box.height))) + 1) - top;
    const clip = { x, y: top, width, height };
    await hideLetters(true);
    for (const moment of MOMENTS) {
      await tab.evaluate(freeze, moment);
      const picture = (await tab.screenshot({ clip })).toString('base64');
      for (const result of await tab.evaluate(compare, { picture, texts, clip })) {
        if (result.ratio < worst.ratio) worst = { ...result, moment, y };
      }
    }
    await hideLetters(false);
  }
  results.push({ name: page.name, where: `${wide} ${lang} ${theme}`, count, ...worst });
}

await onEveryPage(measure, { pages: VIEWS, screens: SCREENS, options: { hasTouch: true } });
results.sort((a, b) => a.ratio - b.ratio);
for (const { ratio, name, where, text, moment, y } of results.slice(0, 8)) {
  console.log(
    ratio.toFixed(2).padStart(6),
    name.padEnd(34),
    where.padEnd(14),
    `"${text}" at ${moment} s, scrolled ${y} px`,
  );
}
const failed = results.filter(({ ratio }) => ratio < LIMIT);
const count = results.reduce((sum, result) => sum + result.count, 0);
console.log(
  `${results.length} views, ${count} texts at ${MOMENTS.length} moments, ${failed.length} views below ${LIMIT}`,
);
process.exitCode = failed.length > 0 ? 1 : 0;
