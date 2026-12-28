import { expect, type Page, test } from '@playwright/test';
import { pinch, swipe } from './swipe';
import { clock, line, photosOf, shows, stands, watch } from './turns';

const told = (page: Page) => page.locator('.stage').getByRole('status');

test('a press on a line shows its box, and of several quick ones the last one counts', async ({ page }) => {
  await page.goto('/en');
  const seen = await watch(page);
  // Pressed by the page itself: two at once, and a third while the box is still coming up, however slow the computer is
  await page.evaluate(() => {
    const press = (slug: string) => document.querySelector<HTMLElement>(`.turns [href$="/${slug}"]`)?.click();
    press('the-garden-box');
    press('the-saffron-box');
    const again = () => {
      if (document.querySelector('.rises[data-turn="the-saffron-box"]:not([hidden])')) press('the-garden-box');
      else requestAnimationFrame(again);
    };
    again();
  });
  await expect(told(page)).toHaveText('Saffron caramel and hazelnut praline.');
  await shows(page, 'The Garden Box', 8000);
  await stands(page);
  const turns = (await seen()).map(({ what, at }) => ({ what: what.split(',')[0], at }));
  // The first wish never comes up, and nothing overlaps
  expect([...new Set(turns.map(({ what }) => what))]).toEqual([
    'the-evening-box stands',
    'the-evening-box sinks',
    'the-saffron-box rises',
    'the-saffron-box sinks',
    'the-garden-box rises',
    'the-garden-box stands',
  ]);
  const start = (what: string) => turns.find((turn) => turn.what === what)?.at ?? 0;
  expect(start('the-saffron-box sinks') - start('the-saffron-box rises')).toBeGreaterThan(1000); // it comes up completely
  await line(page, 'The Evening Box').press('Space');
  await shows(page, 'The Evening Box');
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('the last choice counts, even if the photo of the first one never comes', async ({ page }) => {
  await page.goto('/en');
  await page.route(await photosOf(page, 'the-garden-box'), () => {}); // no answer
  await page.reload();
  const seen = await watch(page);
  await line(page, 'The Garden Box').click();
  await page.waitForTimeout(1000); // the old box is gone, the garden box is waited for
  await line(page, 'The Saffron Box').click();
  await shows(page, 'The Saffron Box', 8000);
  expect((await seen()).filter(({ what }) => what.startsWith('the-garden-box'))).toEqual([]);
});

test('whoever comes back from a chocolate finds its box again', async ({ page }) => {
  await page.goto('/en');
  await line(page, 'The Garden Box').click();
  await stands(page);
  await page.getByRole('link', { name: 'See it The Garden Box' }).click();
  await expect(line(page, 'The Garden Box')).toBeHidden();
  await page.goBack();
  await shows(page, 'The Garden Box');
  await expect(page.locator('[data-turn="the-garden-box"] img')).toHaveAttribute('fetchpriority', 'high');
  await page.reload();
  await shows(page, 'The Evening Box');
});

test('a swipe turns in the direction in which one reads, not near the edge', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only with fingers');
  const pressed = page.locator('.turns [aria-pressed="true"]');
  for (const [language, forwards] of [
    ['en', [300, 120]],
    ['ar', [120, 300]],
  ] as const) {
    await page.goto(`/${language}`);
    await expect.poll(() => clock(page)).toBe('running');
    await swipe(page, 10, 200); // that is the way back of the phone
    await expect(pressed).toHaveAttribute('href', /evening-box$/);
    await swipe(page, forwards[0], forwards[1]);
    await expect(pressed).toHaveAttribute('href', /rose-box$/);
    await stands(page);
    await swipe(page, forwards[1], forwards[0]);
    await expect(pressed).toHaveAttribute('href', /evening-box$/);
    await expect(page).toHaveURL(new RegExp(`/${language}$`)); // a swipe is not a tap
  }
});

test('two fingers zoom, and nothing turns', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only with fingers');
  await page.goto('/en');
  await expect.poll(() => clock(page)).toBe('running');
  await pinch(page);
  expect(await page.evaluate(() => visualViewport?.scale)).toBeGreaterThan(1.5);
  await shows(page, 'The Evening Box');
});

test('only the box itself opens its chocolate, not the liquid around it', async ({ page }) => {
  await page.goto('/en');
  const opens = await page.locator('.piece').evaluate((piece) => {
    const { left, top, width, height } = piece.getBoundingClientRect();
    const at = (x: number, y: number) => !!document.elementFromPoint(left + width * x, top + height * y)?.closest('a');
    return { box: at(0.5, 0.5), above: at(0.5, 0.12), below: at(0.5, 0.85), beside: at(0.03, 0.5) };
  });
  expect(opens).toEqual({ box: true, above: false, below: false, beside: false });
  await page.locator('.piece > a').click();
  await expect(page).toHaveURL(/\/en\/shop\/the-evening-box$/);
});

test('whoever leaves in the middle of a turn comes back to the box that was chosen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/en');
  await page.route(await photosOf(page, 'the-rose-box'), () => {}); // no answer, so the turn lasts longer than leaving
  await page.reload();
  await line(page, 'The Rose Box').click();
  const link = page.getByRole('link', { name: 'See it' });
  await expect(link).toHaveAttribute('href', /rose-box$/); // the box itself is still sinking
  await link.click();
  await expect(page).toHaveURL(/\/en\/shop\/the-rose-box$/);
  await page.goBack();
  // From the first moment, not when the turn would have ended
  await expect(page.locator('[data-turn="the-rose-box"] img')).toHaveAttribute('fetchpriority', 'high');
  await page.waitForTimeout(2000);
  await shows(page, 'The Rose Box');
  expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the first box is there, and the lines lead to the others', async ({ page }) => {
    await page.goto('/en');
    await shows(page, 'The Evening Box');
    await expect(line(page, 'The Garden Box')).toHaveAttribute('href', '/en/shop/the-garden-box');
  });
});
