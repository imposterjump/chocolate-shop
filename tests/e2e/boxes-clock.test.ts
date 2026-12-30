import { expect, type Page, test } from '@playwright/test';
import { clock, line, photosOf, shows, stands, watch } from './turns';

/** The line under the box fills ten times as fast. */
const hurry = (page: Page) =>
  page.evaluate(() => {
    for (const one of document.getAnimations()) {
      if ((one as CSSAnimation).animationName === 'fill') one.updatePlaybackRate(10);
    }
  });

test('the boxes take turns by themselves, every 4 seconds, and the link is always that of the box one sees', async ({
  page,
}) => {
  await page.goto('/en');
  const start = Date.now();
  const seen = await watch(page);
  await shows(page, 'The Evening Box');
  // The clock itself: a busy machine makes every turn a little longer
  const long = (i: Element) => getComputedStyle(i, '::before').animationDuration;
  expect(await page.locator('.turns [data-clock=runs] i').evaluate(long)).toBe('4s');
  await expect.poll(async () => (await seen()).length, { timeout: 12_000 }).toBe(4);
  expect((await seen()).map(({ what }) => what)).toEqual([
    'the-evening-box stands, link /en/shop/the-evening-box',
    'the-evening-box sinks, link /en/shop/the-evening-box',
    'the-rose-box rises, link /en/shop/the-rose-box',
    'the-rose-box stands, link /en/shop/the-rose-box',
  ]);
  expect(Date.now() - start).toBeGreaterThan(4000);
  await expect(page.locator('.stage').getByRole('status')).toHaveText(''); // nobody asked for it, so nobody is told
});

test('the line of the next box is empty until that box stands, then it fills', async ({ page }) => {
  await page.goto('/en');
  await stands(page);
  // How much of the marked line is filled, on every picture of one turn
  const watched = page.evaluate(async () => {
    const filled: { isTurning: boolean; part: number }[] = [];
    const marked = () => document.querySelector('.turns [aria-pressed=true]');
    const first = marked();
    while (filled.length < 5 || filled.at(-1)?.isTurning) {
      await new Promise((next) => requestAnimationFrame(next));
      const line = marked();
      if (!line || line === first) continue;
      const { transform } = getComputedStyle(line.querySelector('i') as Element, '::before');
      const isTurning = !line.matches('[data-clock]');
      filled.push({ isTurning, part: new DOMMatrix(transform).a });
    }
    return filled;
  });
  await hurry(page);
  const turning = (await watched).filter(({ isTurning }) => isTurning);
  expect(turning.length).toBeGreaterThan(5);
  expect(Math.max(...turning.map(({ part }) => part))).toBe(0);
  await page.getByRole('button', { name: 'Stop the boxes' }).click(); // no clock runs: it only marks the box
  const marked = page.locator('.turns [aria-pressed=true] i');
  await expect.poll(() => marked.evaluate((i) => getComputedStyle(i, '::before').transform)).toBe('none');
});

test('the line under a box fills in the direction in which one reads', async ({ page }) => {
  for (const [language, side] of [
    ['en', 'left'],
    ['ar', 'right'],
  ]) {
    await page.goto(`/${language}`);
    const from = await page
      .locator('.turns i')
      .first()
      .evaluate((i) => {
        const { transformOrigin, width } = getComputedStyle(i, '::before');
        return Number.parseFloat(transformOrigin) === Number.parseFloat(width)
          ? 'right'
          : transformOrigin.replace(/^0px .*/, 'left');
      });
    expect(from).toBe(side);
  }
});

test('the pause button stops the boxes until the tab is closed', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Stop the boxes' }).click();
  await page.waitForTimeout(8000);
  await shows(page, 'The Evening Box');
  await page.reload();
  await page.getByRole('button', { name: 'Let the boxes change' }).click();
  await page.mouse.move(0, 0); // it waits while the mouse rests on the shelf
  await expect.poll(() => clock(page)).toBe('running');
});

test('with reduced motion nothing turns by itself, and a press changes the box at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en');
  await expect(page.getByRole('button', { name: 'Stop the boxes' })).toBeHidden();
  await page.waitForTimeout(8000);
  await shows(page, 'The Evening Box');
  await line(page, 'The Rose Box').click();
  await expect(page.locator('[data-turn="the-rose-box"]')).toBeVisible({ timeout: 400 });
});

test('who asked the device for calm and starts the liquid all the same still sees which box it is', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('movement', 'on'));
  await page.goto('/en');
  await expect(page.locator('html')).not.toHaveClass(/still/);
  const thick = (name: string) => () =>
    line(page, name).evaluate((button) => getComputedStyle(button.querySelector('i') as Element, '::before').transform);
  for (const [current, other] of [
    ['The Evening Box', 'The Rose Box'],
    ['The Rose Box', 'The Evening Box'],
  ] as const) {
    await line(page, current).press('Enter');
    await expect(line(page, current)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(thick(current)).toBe('none');
    expect(await thick(other)()).not.toBe('none');
  }
});

test('the clock waits for the keyboard and while the boxes are out of sight', async ({ page }) => {
  await page.goto('/en');
  await expect.poll(() => clock(page)).toBe('running');
  await line(page, 'The Saffron Box').focus();
  await page.keyboard.press('Shift+Tab'); // from here on the browser knows that it is the keyboard
  await expect.poll(() => clock(page)).toBe('paused');
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect.poll(() => clock(page)).toBe('running');
  await page.evaluate(() => scrollTo({ top: innerHeight * 0.8, behavior: 'instant' }));
  await expect.poll(() => clock(page)).toBe('paused');
});

test('the clock waits while another page is on its way, and goes on for whoever stays after all', async ({ page }) => {
  await page.goto('/en');
  await page.route('**/en/shop/**', () => {}); // no answer
  await page.getByRole('link', { name: 'See it' }).click();
  await page.mouse.move(0, 0);
  await expect.poll(() => clock(page)).toBe('paused');
  await page.getByRole('banner').getByRole('link', { name: 'LAYL' }).click();
  await page.mouse.move(0, 0);
  await expect.poll(() => clock(page)).toBe('running');
});

test('a chocolate that is opened in a new tab does not stop the boxes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone opens new tabs in its own menu');
  await page.goto('/en');
  await page.getByRole('link', { name: 'See it' }).click({ modifiers: ['ControlOrMeta'] });
  await page.mouse.move(0, 0);
  await expect.poll(() => clock(page)).toBe('running');
});

test('a box whose photo does not arrive is skipped, unless somebody asks for it', async ({ page }) => {
  await page.goto('/en');
  const photo = page.locator('[data-turn="the-rose-box"] img');
  await page.route(await photosOf(page, 'the-rose-box'), (route) => route.abort());
  await page.reload();
  await shows(page, 'The Garden Box', 14_000);
  await stands(page);
  await line(page, 'The Rose Box').click();
  await shows(page, 'The Rose Box');
  await expect(photo).toBeHidden(); // no broken picture
  await stands(page);
  await page.unrouteAll();
  await line(page, 'The Evening Box').click();
  await line(page, 'The Rose Box').click();
  await expect(photo).toBeVisible(); // the connection is back
});

test('while no other photo is there the box stays, and every full line asks for them again', async ({ page }) => {
  await page.goto('/en');
  const first = await photosOf(page, 'the-evening-box');
  await page.route('**/media/**', (route) => route.abort());
  await page.route(first, (route) => route.continue());
  await page.reload();
  await stands(page);
  await hurry(page);
  await page.waitForTimeout(2000); // three lines
  await shows(page, 'The Evening Box');
  await page.unrouteAll();
  await shows(page, 'The Rose Box');
});
