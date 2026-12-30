// Photographs the moving ground of the shop for the admin, where nothing moves: once for each mode. Run it when a ground
// has changed. The app must be running, not in production: only there the liquid can be frozen.
//
//   node --env-file-if-exists=.env scripts/ground.mjs
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { BASE, open } from './open.mjs';

const browser = await chromium.launch({ channel: 'msedge' });
for (const theme of /** @type {const} */ (['light', 'dark'])) {
  const tab = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    reducedMotion: 'reduce',
    bypassCSP: true,
  });
  await open(tab, { path: '/shop/the-evening-box' }, { lang: 'en', theme });
  await tab.addStyleTag({
    content: 'body * { visibility: hidden !important } .ground { visibility: visible !important }',
  });
  await tab.evaluate(() => {
    document.documentElement.dataset.at = '12'; // seconds: one broad ribbon in light mode, one thin line in dark mode
    return new Promise((done) => setTimeout(done, 500));
  });
  const picture = await sharp(await tab.screenshot())
    .webp({ quality: 90, effort: 6, smartSubsample: true }) // with 80 more of the soft shades fall into steps
    .toBuffer();
  writeFileSync(`src/app/ground-${theme}.webp`, picture);
  console.log(`${theme}: ${(picture.length / 1024).toFixed(1)} KB from ${BASE}`);
}
await browser.close();
