import { expect, type Page, test } from '@playwright/test';
import { drag, swipe } from './swipe';

// Of the samples: the Rose Box costs 155 and has 3 photos. Of Raspberry and Rose, 140, only 3 are left. Of the Evening
// Box, 165, there are 60
const ROSE = '/en/shop/the-rose-box';
const RARE = '/en/shop/raspberry-and-rose';
const add = (page: Page) => page.getByRole('button', { name: /^Add to cart/ });
const more = (page: Page) => page.getByRole('button', { name: 'One more' });
const photo = (page: Page, number: number) => page.getByRole('radio', { name: `Photo ${number} of 3` });
const onStage = (page: Page) => page.locator('[data-turn]:not([hidden])');

test('a box has one price, and the button says what everything costs', async ({ page }) => {
  await page.goto(ROSE);
  await expect(page).toHaveTitle('The Rose Box · LAYL');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Raspberry, rose/);
  await expect(page.locator('.option')).toMatchAriaSnapshot('- text: A box of 15 pieces AED 155');
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 155');
  await more(page).click();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 310');
});

test('an offer shows the old price too', async ({ page }) => {
  await page.goto('/en/shop/pistachio-and-orange-blossom');
  await expect(page.locator('.option')).toMatchAriaSnapshot('- text: A box of 15 pieces AED 135 was AED 150');
});

test('nobody can choose more than there are, and hears why', async ({ page }) => {
  await page.goto(RARE);
  const said = page.locator('.bar').getByRole('status').first();
  await expect(page.locator('.option')).toContainText('Only 3 boxes left');
  await more(page).click();
  await expect(said).toBeEmpty();
  await more(page).click();
  await expect(said).toHaveText('Only 3 boxes left');
  await more(page).press('Enter');
  await expect(more(page)).toBeFocused();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 420');
});

test('the open menu stands alone, without the button behind its glass', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 901, 'Wide screens have no menu');
  await page.goto(ROSE);
  const add = page.getByText(/^Add to cart/); // by its text: everything outside of a dialog has no role
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
  await expect(add).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(add).toBeVisible();
});

test('nobody can order more than 50 of one kind, even if there are more', async ({ page }) => {
  await page.goto('/en/shop/the-evening-box');
  for (let i = 0; i < 49; i++) await more(page).click();
  await expect(page.getByText('Up to 50 at a time.')).toBeInViewport({ ratio: 1 });
  await more(page).press('Enter');
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 8,250');
});

test('at the limit nothing moves under the thumb, and the reason covers no line', async ({ page }) => {
  const size = page.viewportSize() ?? { width: 390, height: 664 };
  for (const [address, plus, there, why, hours] of [
    ['/ar/shop/the-rose-box', 'أكثر بواحدة', 14, 'بقيت 14 علبة فقط', 'يحتاج التوصيل إلى 24 ساعة على الأقل.'],
    [
      '/en/shop/pistachio-and-orange-blossom',
      'One more',
      30,
      'Only 30 boxes left',
      'Delivery takes at least 24 hours.',
    ],
  ] as const) {
    await page.goto(address);
    const more = page.getByRole('button', { name: plus });
    const before = await more.boundingBox();
    for (let i = 1; i < there; i++) await more.click();
    const reason = page.getByText(why);
    await expect(reason).toBeInViewport({ ratio: 1 });
    expect(await more.boundingBox()).toEqual(before);

    // A small window has no room to spare. At the end of the page nothing may stay covered
    await page.setViewportSize({ width: 360, height: 500 });
    await page.locator('.panel').evaluate((slab) => slab.scrollIntoView({ block: 'end' }));
    const line = await page.getByText(hours).boundingBox();
    expect((line?.y ?? 0) + (line?.height ?? 0)).toBeLessThanOrEqual((await reason.boundingBox())?.y ?? 0);
    await page.setViewportSize(size);
  }
});

test('name, price, the 24 hours and the button are seen before anything is scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 600 });
  for (const [address, hours] of [
    [RARE, 'Delivery takes at least 24 hours.'],
    ['/ar/shop/raspberry-and-rose', 'يحتاج التوصيل إلى 24 ساعة على الأقل.'],
  ] as const) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
    const bar = await page.locator('.bar').boundingBox();
    const last = await page.getByText(hours).boundingBox();
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(600);
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
  }
});

test('the photos change with the small pictures and the arrow keys, and the last choice counts', async ({ page }) => {
  await page.goto(ROSE);
  const third = await page.locator('[data-turn]').nth(2).getAttribute('data-turn');
  await page.locator('.shots label').nth(1).click();
  await page.locator('.shots label').nth(2).click(); // the second is still on its way
  await expect(photo(page, 3)).toBeChecked();
  await expect(onStage(page)).toHaveAttribute('data-turn', third ?? '', { timeout: 8000 });

  await photo(page, 3).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(photo(page, 2)).toBeChecked();
  await expect(onStage(page)).not.toHaveAttribute('data-turn', third ?? '');
});

test('a swipe shows the next photo, and stops at the last one', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only with fingers');
  await page.goto(ROSE);
  for (const number of [2, 3, 3]) {
    await swipe(page, 300, 120);
    await expect(photo(page, number)).toBeChecked();
  }
  await swipe(page, 120, 300);
  await expect(photo(page, 2)).toBeChecked();
});

test('a finger on the small pictures scrolls the page like everywhere else', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only with fingers');
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto(ROSE);
  const small = await page.locator('.shots').boundingBox();
  await drag(page, { x: 180, y: (small?.y ?? 0) + 30 }, { x: 180, y: (small?.y ?? 0) - 70 });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
});

test('after Back from another page the marked picture is the one on the stage', async ({ page }) => {
  await page.goto(ROSE);
  await page.locator('.shots label').nth(2).click();
  await expect(photo(page, 3)).toBeChecked();
  await page.goto('about:blank');
  await page.goBack();
  await expect(photo(page, 1)).toBeChecked();
});

test('an address that does not exist is answered with 404, a broken one with 400', async ({ page }) => {
  expect((await page.goto('/en/shop/nothing'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const broken of ['/en/shop/%00', '/en/shop/%00.x', '/en/shop/%ff', '/ar/50%']) {
    expect((await page.request.get(broken)).status()).toBe(400);
  }
  expect((await page.request.get('/en?utm=50%off')).status()).toBe(200); // links from an advertisement look like this
});

/** From the landing page to the first box. Gives what the browser moved meanwhile. */
async function open(page: Page) {
  await page.goto('/en');
  await page.evaluate(() => {
    const names = new Set<string>();
    Object.assign(window, { names });
    const look = () => {
      for (const { effect } of document.getAnimations()) {
        const part = effect instanceof KeyframeEffect ? effect.pseudoElement : null;
        if (part?.startsWith('::view-transition-group')) names.add(part);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole('link', { name: 'See it' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Evening Box' })).toBeFocused();
  return () => page.evaluate(() => [...(window as unknown as { names: Set<string> }).names]);
}

const BOX = '::view-transition-group(piece-the-evening-box)';

test('from the landing page the box travels to its own page, and its name gets the focus', async ({ page }) => {
  await expect.poll(await open(page)).toContain(BOX); // the focus is there a moment earlier
});

test('it does not travel when the movement is stopped', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('movement', 'off'));
  const moved = await open(page);
  await page.waitForTimeout(500);
  expect(await moved()).not.toContain(BOX);
});

test('a link leads to the title of the page, "Back" to the place one came from', async ({ page }) => {
  await page.goto('/en');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).not.toBeFocused(); // nobody pressed a link yet
  const tiles = page.locator('#all').getByRole('link');
  const place = () => page.evaluate(() => scrollY);
  await tiles.last().scrollIntoViewIfNeeded();
  const before = await place();
  expect(before).toBeGreaterThan(100);
  await tiles.last().click();
  await expect(title).toBeFocused();
  expect(await place()).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/en$/);
  await expect.poll(place).toBe(before);
  await expect(title).not.toBeFocused();
  await tiles.first().click();
  await expect(title).toBeFocused();
  await page.getByRole('banner').getByRole('link', { name: /^LAYL/ }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(title).toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('one sees what it is and what it costs', async ({ page }) => {
    await page.goto(ROSE);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Rose Box');
    await expect(onStage(page).getByRole('img')).toBeVisible();
    await expect(page.locator('.option')).toContainText('AED 155');
  });
});
