// Looks at every page in every size, language and mode and reports what a person would complain about: sideways
// scrolling, script errors, missing texts, text that is cut off or behind the camera of an iPhone, targets under 44 px,
// text under 14 px, contrast below 4.5 on paper, a main action one has to scroll for. Text on the moving stage is
// measured by check-glass.mjs. On phones, where most customers are, also: all that belongs to the first screen is there,
// the main action in reach of the thumb, the header leaves and returns, and no bar hides the end of a page. The app must
// be running.
//
//   npm run test:layout                  all pages of pages.mjs
//   npm run test:layout -- "item|menu"   only these
import { inspect, inspectFirst, inspectPhone } from './inspect.mjs';
import { BASE, onEveryPage, open } from './open.mjs';

// Phones upright and on their side (what a browser really shows while its own bars are visible, not the size of the
// glass), a small tablet or an opened folding phone, a tablet, the smallest window with the wide layout, computers. Two of
// them once more with text at 200%. The first one is a computer at 400% zoom
const SCREENS = [
  '320x256 320x480 360x600 390x664 390x664x200 430x740 844x340',
  '600x960 820x1106 901x600 901x600x200 1024x768 1280x800 1440x900 1920x1080 2560x1440',
].flatMap((sizes) =>
  sizes.split(' ').map((size) => {
    const [width, height, text] = size.split('x').map(Number);
    const isForBoth = width === 390 || width === 1440; // the modes differ in colour, not in size
    return { width, height, text, themes: isForBoth ? ['light', 'dark'] : ['light'] };
  }),
);
// Two of the phones are iPhones: on its side with the camera, upright with the home line
const NOTHING = { left: 0, right: 0, bottom: 0 };
const INSETS = { 844: { left: 59, right: 59, bottom: 21 }, 430: { ...NOTHING, bottom: 34 } };

const findings = new Map();
let lowest = 99;
let measured = 0;

async function look(tab, { page, width, height, text, lang, theme }) {
  const errors = [];
  const onError = ({ message }) => errors.push(message);
  const onMessage = (message) => {
    const { url } = message.location();
    const isOwn404 = url === tab.url() && message.text().startsWith('Failed to load resource');
    if (message.type() === 'error' && !isOwn404) errors.push(`${message.text()} ${url.replace(BASE, '')}`);
  };
  tab.on('pageerror', onError).on('console', onMessage);
  const inset = INSETS[width] ?? NOTHING;
  const device = await tab.context().newCDPSession(tab);
  await device.send('Emulation.setSafeAreaInsetsOverride', { insets: inset });
  await open(tab, page, { lang, theme });
  if (text) {
    await tab.evaluate((size) => {
      document.documentElement.style.fontSize = `${size}%`;
    }, text);
  }
  const result = await tab.evaluate(inspect, inset);
  // Phones show all of it at once, the smallest ones and larger screens the main action. On its side or with large
  // text one has to scroll
  const first = height < 400 || text ? [] : (page.first ?? []).slice(0, width >= 360 && width < 500 ? undefined : 1);
  const more = await tab.evaluate(inspectFirst, first);
  if (width < 500) more.push(...(await tab.evaluate(inspectPhone, inset)));
  tab.off('pageerror', onError).off('console', onMessage);
  await device.detach();

  lowest = Math.min(lowest, result.lowest);
  measured += result.measured;
  const unwanted = errors.filter((error) => !page.wanted?.test(error)).map((error) => `script error: ${error}`);
  for (const finding of [...result.found, ...more, ...unwanted]) {
    const where = `${page.name} ${lang} ${width}${text ? ` at ${text}%` : ''} ${theme}`;
    findings.set(finding, [...(findings.get(finding) ?? []), where]);
  }
}

const count = await onEveryPage(look, { screens: SCREENS, options: { hasTouch: true } });
console.log(`${count} pages, ${measured} texts on paper, lowest contrast ${lowest.toFixed(2)}`);
for (const [text, where] of findings) {
  const more = where.length > 3 ? ` and ${where.length - 3} more` : '';
  console.log(`- ${text}\n    ${where.slice(0, 3).join(' | ')}${more}`);
}
console.log(findings.size > 0 ? `${findings.size} findings.` : 'Nothing found.');
process.exitCode = findings.size > 0 ? 1 : 0;
