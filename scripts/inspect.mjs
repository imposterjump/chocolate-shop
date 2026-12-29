// What check-layout.mjs does inside each page. These functions run in the browser, so none of them can use anything from
// outside itself.

/** On every screen. inset is what an iPhone keeps for itself: the camera at both sides, the home line below. */
export function inspect(inset) {
  const found = [];
  const root = document.body;
  const all = [...root.querySelectorAll('*:not(script, style, svg, svg *, nextjs-portal)')];
  const style = (el) => getComputedStyle(el);
  const name = (el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class')} in .${el.parentElement?.className}`;
  // Words for screen readers are 1 px large, and what is inside a closed <details> has a size too
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 1 && box.height > 1 && el.checkVisibility({ visibilityProperty: true });
  };
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
  const texts = all.filter((el) => hasText(el) && visible(el) && !el.closest('.sr-only, option'));

  const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (extra > 0) found.push(`sideways scrolling: ${extra} px`);
  if (texts.some((el) => /undefined|NaN|\[object/.test(el.textContent))) found.push('missing text');
  for (const el of texts) {
    if (Number.parseFloat(style(el).fontSize) < 13.9) found.push(`text under 14 px: ${name(el)}`);
  }

  // An invisible ::after may enlarge the area that can be pressed
  for (const el of root.querySelectorAll('button, a, select, summary, label:has(input), textarea, input')) {
    if (!visible(el) || el.closest('.sr-only') || el.matches('label input')) continue;
    const after = getComputedStyle(el, '::after');
    const isLarger = after.content !== 'none' && after.position === 'absolute' && after.display !== 'none';
    const box = el.getBoundingClientRect();
    const height = Math.max(box.height, isLarger ? Number.parseFloat(after.height) : 0);
    const width = Math.max(box.width, isLarger ? Number.parseFloat(after.width) : 0);
    if (Math.min(width, height) < 43.5) {
      found.push(`target of ${Math.round(width)} x ${Math.round(height)} px: ${name(el)}`);
    }
  }

  /** Every line that can be read inside an element, without the words for screen readers. */
  const linesOf = (el) => {
    const lines = [];
    const range = document.createRange();
    const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      if (words.currentNode.parentElement.closest('.sr-only')) continue;
      range.selectNodeContents(words.currentNode);
      lines.push(...range.getClientRects());
    }
    return lines;
  };
  for (const el of root.querySelectorAll('.btn, .cell, h1, h2, h3, .option, .option span')) {
    if (!visible(el) || el.closest('.sr-only')) continue;
    const box = el.getBoundingClientRect();
    const isButton = el.matches('.btn, .cell');
    const isOut = ({ left, right, top, bottom }) =>
      left < box.left - 1 || right > box.right + 1 || (isButton && (top < box.top - 1 || bottom > box.bottom + 1));
    if (linesOf(el).some(isOut)) found.push(`cut off: ${name(el)}`);
  }

  const pictures = [...root.querySelectorAll('button svg, a > i, label img')].filter(visible); // pressed without words
  for (const el of [...texts, ...pictures]) {
    let lines = pictures.includes(el) ? [el.getBoundingClientRect()] : linesOf(el);
    let scrolls = false;
    let goesOnBelow = false;
    for (let at = el; at !== root; at = at.parentElement) {
      const { overflowX, overflowY, textOverflow } = style(at);
      scrolls ||= /auto|scroll/.test(overflowX) && at.scrollWidth > at.clientWidth;
      if (/auto|scroll/.test(overflowY) && at.scrollHeight > at.clientHeight) {
        goesOnBelow = true;
        // What lies further down can be reached, if the list itself is all there
        const { top, bottom } = at.getBoundingClientRect();
        lines = lines.map(({ left, right }) => ({ left, right, top, bottom }));
      }
      if (scrolls || textOverflow === 'ellipsis') break;
      if (!/hidden|clip/.test(overflowY)) continue;
      const box = at.getBoundingClientRect();
      const isOut = ({ left, right, top, bottom }) =>
        left < box.left - 1 || right > box.right + 1 || top < box.top - 1 || bottom > box.bottom + 1;
      if (lines.some(isOut)) found.push(`cut off by .${at.className}: ${name(el)}`);
    }
    if (scrolls) continue;
    if (lines.some(({ left, right }) => left < inset.left - 1 || right > innerWidth - inset.right + 1)) {
      found.push(`behind the camera: ${name(el)}`);
    }
    if (goesOnBelow || innerHeight < 400 || !el.closest('.bar, .shelf, .menu')) continue;
    if (lines.some(({ bottom }) => bottom > innerHeight - inset.bottom)) found.push(`on the home line: ${name(el)}`);
  }

  // Contrast on paper: walk up to the first solid background and mix everything on the way
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  const parse = (css) => {
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = css; // turns any colour of CSS into numbers
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const mix = (top, below) => [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1);
  const light = (colour) => {
    const [r, g, b] = colour.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  let lowest = 99;
  let measured = 0;
  for (const el of texts) {
    if (el.closest('.stage, .slab, .header, [disabled], [aria-disabled="true"], :has(> :disabled)')) continue;
    const layers = [];
    let strength = 1;
    for (let at = el; at; at = at.parentElement) {
      strength *= Number(style(at).opacity);
      const colour = parse(style(at).backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] === 1) break;
    }
    const back = layers.reduceRight((below, layer) => mix(layer, below), [255, 255, 255, 1]);
    const [r, g, b, a] = parse(style(el).color);
    const [one, two] = [light(mix([r, g, b, a * strength], back)), light(back)];
    const ratio = (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
    measured++;
    lowest = Math.min(lowest, ratio);
    if (ratio < 4.5) found.push(`contrast ${ratio.toFixed(2)}: ${name(el)}`);
  }
  return { found: [...new Set(found)], lowest, measured };
}

/** What one has to see before anything is scrolled, the main action first. */
export function inspectFirst(first) {
  const found = [];
  const box = (el) => el.getBoundingClientRect();
  const bar = document.querySelector('.bar');
  const floor = (el) => (bar && !bar.contains(el) ? box(bar).top : innerHeight);
  for (const [n, selector] of first.entries()) {
    const canBeSeen = (el) =>
      box(el).width > 1 &&
      box(el).height > 1 &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const all = [...document.querySelectorAll(selector)].filter(canBeSeen);
    if (all.length === 0) found.push(`first screen: ${selector} is missing`);
    for (const el of all) {
      const { top, bottom } = box(el);
      if (top < 0 || bottom > floor(el) + 1) found.push(`first screen: ${selector} is not visible`);
      if (innerWidth < 500 && n === 0 && el.matches('.btn') && top + bottom < innerHeight) {
        found.push(`first screen: ${selector} is out of reach of the thumb`);
      }
    }
  }
  return found;
}

/** On phones only. */
export async function inspectPhone(inset) {
  const found = [];
  const box = (el) => el.getBoundingClientRect();
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  for (const el of document.querySelectorAll(
    'input:not([type=radio], [type=checkbox], [type=file]), textarea, select',
  )) {
    if (box(el).width > 0 && Number.parseFloat(getComputedStyle(el).fontSize) < 16) {
      found.push('field under 16 px: iPhones zoom into it');
    }
  }
  const words = document.querySelector('.stage .say');
  const piece = document.querySelector('.stage .piece');
  if (words && piece && box(words).bottom > box(piece).top + box(piece).height * 0.2) {
    found.push('the words touch the chocolate');
  }

  if (document.querySelector('.menu')) return found; // the page behind an open menu stands still

  const header = document.querySelector('.header');
  if (header && document.documentElement.scrollHeight > innerHeight + 500) {
    // Step by step for up to three seconds: on a busy computer the header begins to listen late
    const scrolls = async (from, by, isRight) => {
      for (let i = 0; i < 30 && !isRight(); i++) {
        scrollTo(0, from + by * i);
        await wait(100);
      }
      return isRight();
    };
    const hasLeft = await scrolls(420, 4, () => box(header).bottom <= 1);
    if (!hasLeft) found.push('header: does not leave while reading on');
    const isBack = await scrolls(330, -1, () => box(header).top >= -1);
    if (!isBack) found.push('header: does not come back');
  }
  scrollTo(0, 99999);
  await wait(100);
  const last = [...document.querySelectorAll('footer :is(a, button, span)')].at(-1);
  if (last?.checkVisibility() && !document.querySelector('.dialog')) {
    const { left, right, top, bottom } = box(last);
    const there = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    if (!last.contains(there)) found.push('end of the page: something lies on the last line');
    if (bottom > innerHeight - inset.bottom) found.push('end of the page: the last line is on the home line');
  }
  return found;
}
