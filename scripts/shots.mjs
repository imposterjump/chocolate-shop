// Pictures of the first screen of every page in both languages and modes, for the design loops, into shots/. The app
// must be running.
//
//   npm run shots                 every page
//   npm run shots -- "item|menu"  only these
import { mkdirSync } from 'node:fs';
import { onEveryPage, open } from './pages.mjs';

const SCREENS = [
  { width: 390, height: 664 },
  { width: 360, height: 600 },
  { width: 1440, height: 900 },
];

mkdirSync('shots', { recursive: true });
const count = await onEveryPage(
  async (tab, { page, width, lang, theme }) => {
    await open(tab, page, { lang, theme });
    await tab.screenshot({ path: `shots/${page.name}-${width}-${lang}-${theme}.png` });
  },
  { screens: SCREENS, options: { deviceScaleFactor: 2 } },
);
console.log(`${count} pictures in shots/`);
