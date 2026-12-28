import type { Page } from '@playwright/test';

/** Fingers at a height where a chocolate stands on every phone. */
async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', points: number[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((x, id) => ({ x, y: 200, id })) });
}

/** One finger moves sideways. */
export async function swipe(page: Page, from: number, to: number) {
  const send = await fingers(page);
  await send('touchStart', [from]);
  for (const part of [0.3, 0.6, 1]) await send('touchMove', [from + (to - from) * part]);
  await send('touchEnd', []);
}

/** Two fingers move apart. */
export async function pinch(page: Page) {
  const send = await fingers(page);
  await send('touchStart', [170]);
  await send('touchStart', [170, 220]);
  for (let step = 1; step <= 10; step++) await send('touchMove', [170 - step * 12, 220 + step * 12]);
  await send('touchEnd', [50]);
  await send('touchEnd', []);
}

/** One finger moves from here to there, slowly enough for the page to follow. */
export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [from]);
  for (let step = 1; step <= 10; step++) {
    await send('touchMove', [{ x: from.x + ((to.x - from.x) * step) / 10, y: from.y + ((to.y - from.y) * step) / 10 }]);
  }
  await send('touchEnd', []);
}
