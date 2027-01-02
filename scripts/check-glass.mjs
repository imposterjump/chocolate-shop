// Contrast of every text on the moving ground, on glass and in the header, measured in rendered pixels. Tools such as
// axe cannot judge text over a moving picture. This hides the letters, takes pictures of what is behind them at ten
// different moments and compares the letters with the 2% that come closest to their own colour. WCAG AA needs 4.5.
// The still picture of the admin is measured in the same way, once.
// The app must be running, not in production: only there the liquid can be frozen.
//
//   npm run test:glass                 all views
//   npm run test:glass -- "item|menu"  only these
import { onEveryPage, open, settled } from './open.mjs';
import { PAGES } from './pages.mjs';

const MOMENTS = [3, 21, 44, 68, 97, 131, 172, 215, 268, 333]; // seconds
const LIMIT = 4.5;
const SCREENS = [
  { width: 360, height: 600 },
  { width: 390, height: 664 },
  { width: 901, height: 600 },
  { width: 1440, height: 900 },
];
const LONG = 'Raspberry, rose and pistachio with saffron from the old town'; // the longest name there can be
// All pages, and what differs only by its ground: the other boxes and chocolates. The frame of the admin is the same
// everywhere, the page 'admin' shows it
const VIEWS = [
  ...PAGES.filter(({ isTeam }) => !isTeam),
  // The line of an order makes the box smaller, and the ground goes by the box: another part of it runs behind the words
  ...PAGES.filter(({ name }) => ['home', 'home-next'].includes(name)).flatMap((page) =>
    [2, 3, 4].map((n) => ({
      ...page,
      name: `${page.name}, box ${n}`,
      press: `.turns a:nth-child(${n})`,
      shows: `.word[data-on]:nth-child(${n})`,
    })),
  ),
  ...['the-evening-box', 'the-garden-box', 'the-saffron-box', 'pistachio-and-orange-blossom'].map((slug) => ({
    name: `item ${slug}`,
    path: `/shop/${slug}`,
  })),
];
const INSIDE = '.stage, .slab, .header, .menu, .sidebar, .tile[data-live]';
// What nobody reads, or cannot be used. The letters on the plaque are chocolate on chocolate, the field beside it says the same
const NOT = '.sr-only, .plaque, option, :disabled, [aria-disabled="true"], :has(> :disabled)';

/** Runs inside the page: every text in these parts that can be seen right now, its place and its colour. */
function textsIn({ inside, not }) {
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  const canBeSeen = (el, { left, right, top, bottom }) => {
    if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) return false;
    const inFront = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return inFront !== null && (el.contains(inFront) || inFront.contains(el));
  };
  return [...document.querySelectorAll('body *')].flatMap((el) => {
    // What is inside a closed <details> has a place too, and so have words for screen readers, which are 1 px large
    if (!el.closest(inside) || el.closest(not) || el.offsetWidth <= 1) return [];
    if (!el.checkVisibility({ visibilityProperty: true })) return [];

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
  const { bottom = 0 } = document.querySelector('.stage')?.getBoundingClientRect() ?? {};
  return Math.floor(Math.max(0, Math.min(bottom - 80, document.documentElement.scrollHeight - innerHeight)));
};

/** Runs inside the page. One step back up brings the header of a phone back. */
async function scrollThere(y) {
  scrollTo(0, y + 20);
  await new Promise(requestAnimationFrame);
  scrollTo(0, y);
  await new Promise((done) => setTimeout(done, 500));
}

/** Runs inside the page: the tile of this link is reached, and all its words can be seen. */
const reach = (link) => {
  link.focus({ preventScroll: true });
  link.closest('.tile').scrollIntoView({ block: 'center', behavior: 'instant' });
};

/** Runs inside the page. */
const freeze = (second) => {
  document.documentElement.dataset.at = second;
  return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};

const results = [];

async function measure(tab, { page, width: wide, height: high, lang, theme }) {
  await open(tab, page, { lang, theme });
  if ((await tab.locator('.stage, .login, .admin').count()) === 0) return; // on paper check-layout.mjs measures
  const moments = (await tab.locator('.stage').count()) > 0 ? MOMENTS : [0];
  await tab.addStyleTag({
    content: `[data-blank] body * { color: transparent !important }
      [data-blank] svg { visibility: hidden !important }
      .tile a::after { pointer-events: none } /* it lies over the price and the notes, and they would count as hidden */`,
  });
  const hideLetters = (hide) =>
    tab.evaluate((hide) => document.documentElement.toggleAttribute('data-blank', hide), hide);
  let worst = { ratio: 99 };
  let count = 0;
  const end = await tab.evaluate(endOfStage);
  const places = [];
  for (let y = 0; y < end + high / 2; y += high / 2) {
    places.push([`scrolled ${y} px`, () => tab.evaluate(scrollThere, Math.min(y, end))]);
  }
  // The liquid of a tile flows only while somebody is there
  const tiles = page.name === 'home' ? await tab.locator('.tile:has(canvas) a').all() : [];
  await tiles[0]?.evaluate((link, name) => (link.textContent = name), LONG);
  places.push(...tiles.map((link, n) => [`tile ${n + 1}`, () => link.evaluate(reach)]));

  for (const [place, goThere] of places) {
    await goThere();
    await tab.evaluate(settled);
    const texts = await tab.evaluate(textsIn, { inside: INSIDE, not: NOT });
    if (texts.length === 0 && page.press) continue; // a question lies over all of it
    count += texts.length;

    const edge = (side) => texts.map(({ box }) => side(box));
    const x = Math.floor(Math.min(...edge((box) => box.x)));
    const top = Math.floor(Math.min(...edge((box) => box.y)));
    const width = Math.min(wide, Math.ceil(Math.max(...edge((box) => box.x + box.width))) + 1) - x;
    const height = Math.min(high, Math.ceil(Math.max(...edge((box) => box.y + box.height))) + 1) - top;
    const clip = { x, y: top, width, height };
    await hideLetters(true);
    for (const moment of moments) {
      await tab.evaluate(freeze, moment);
      const picture = (await tab.screenshot({ clip })).toString('base64');
      for (const result of await tab.evaluate(compare, { picture, texts, clip })) {
        if (result.ratio < worst.ratio) worst = { ...result, moment, place };
      }
    }
    await hideLetters(false);
  }
  results.push({ name: page.name, where: `${wide} ${lang} ${theme}`, count, ...worst });
}

await onEveryPage(measure, { pages: VIEWS, screens: SCREENS, options: { hasTouch: true } });
results.sort((a, b) => a.ratio - b.ratio);
for (const { ratio, name, where, text, moment, place } of results.slice(0, 8)) {
  console.log(ratio.toFixed(2).padStart(6), name.padEnd(34), where.padEnd(14), `"${text}" at ${moment} s, ${place}`);
}
const failed = results.filter(({ ratio }) => ratio < LIMIT);
const count = results.reduce((sum, result) => sum + result.count, 0);
console.log(
  `${results.length} views, ${count} texts at ${MOMENTS.length} moments, ${failed.length} views below ${LIMIT}`,
);
process.exitCode = failed.length > 0 ? 1 : 0;
