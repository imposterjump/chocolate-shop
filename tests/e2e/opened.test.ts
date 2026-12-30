import { expect, type Locator, type Page, test } from '@playwright/test';
import { db } from './database';
import { kept } from './kept-cart';

// What a press opens comes into sight on a phone, between the header and the bar at the lower edge (NFR-UX-08)

const EVENING = '/en/shop/the-evening-box';
const SIZES = [
  { width: 390, height: 664 },
  { width: 360, height: 600 },
];
const gift = (page: Page) => page.locator('.fold > summary');
const plaque = (page: Page) => page.getByLabel('A name on a chocolate plaque');
const place = (page: Page) => page.evaluate(() => scrollY);
test.afterAll(() => db.$disconnect());

/** Pressed as a thumb does it, where the row first stands above the bar. A test's own click would scroll it higher. */
async function press(page: Page, row: Locator) {
  await row.evaluate((element) => {
    const bar = document.querySelector('.bar')?.getBoundingClientRect().top ?? 0;
    scrollBy({ top: Math.max(0, element.getBoundingClientRect().bottom - bar), behavior: 'instant' });
  });
  const box = await row.boundingBox();
  await page.mouse.click((box?.x ?? 0) + 30, (box?.y ?? 0) + (box?.height ?? 0) / 2);
}

/** All of it stands above the bar, and below the header if that is there. */
async function isSeen(page: Page, part: Locator) {
  const [box, header, bar] = await Promise.all([
    part.boundingBox(),
    page.locator('.header').boundingBox(),
    page.locator('.bar').boundingBox(),
  ]);
  if (!box || !header || !bar) return false;
  return box.y >= Math.max(0, header.y + header.height - 1) && box.y + box.height <= bar.y + 1;
}
const seen = async (page: Page, ...parts: Locator[]) => {
  for (const part of parts) await expect.poll(() => isSeen(page, part)).toBe(true);
};

for (const size of SIZES) {
  const at = `${size.width} × ${size.height}`;

  test(`"Make it a gift" at ${at}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(EVENING, { waitUntil: 'networkidle' });
    await press(page, gift(page));
    await seen(page, gift(page), plaque(page));
    const card = page.locator('.option').filter({ hasText: 'Greeting card' });
    await press(page, card);
    await seen(page, card, page.getByLabel('What should the card say?'));
  });

  test(`a gift that is changed from the cart at ${at}`, async ({ page }) => {
    await page.setViewportSize(size);
    await kept(page, [{ slug: 'the-evening-box', inscription: 'Sara' }]);
    await page.goto('/en/cart', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Change', exact: true }).click();
    await expect(plaque(page)).toHaveValue('Sara');
    await seen(page, gift(page), plaque(page));
  });

  test(`a day and a time, and who receives it, at ${at}`, async ({ page }) => {
    await page.setViewportSize(size);
    await kept(page, [{ slug: 'the-evening-box' }]);
    await page.goto('/en/checkout', { waitUntil: 'networkidle' });
    const pick = page.locator('.option').filter({ hasText: 'Choose a day and time' });
    await press(page, pick);
    await seen(page, pick, page.getByRole('group', { name: 'Day', exact: true }));
    const other = page.locator('.option').filter({ hasText: 'Someone else will receive it' });
    await press(page, other);
    await seen(page, other, page.getByLabel('Name of the recipient'), page.getByLabel('UAE mobile of the recipient'));
  });
}

test('nothing moves if all of it is in sight already, and nothing by itself', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(EVENING, { waitUntil: 'networkidle' });
  const before = await gift(page).evaluate((summary) => {
    scrollBy(0, summary.getBoundingClientRect().top - 90); // somebody has read on, so there is room below it
    return scrollY;
  });
  expect(before).toBeGreaterThan(0);
  await gift(page).click();
  await expect(plaque(page)).toBeVisible();
  await page.waitForTimeout(300);
  expect(await place(page)).toBe(before);
  // Nor when it is closed, even if the bar covers a part of the row
  const [x, y] = await gift(page).evaluate((summary) => {
    scrollBy(
      0,
      summary.getBoundingClientRect().bottom - (document.querySelector('.bar')?.getBoundingClientRect().top ?? 0) - 20,
    );
    const { left, top } = summary.getBoundingClientRect();
    return [left + 30, top + 10];
  });
  const there = await place(page);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(plaque(page)).toBeHidden();
  await page.waitForTimeout(300);
  expect(await place(page)).toBe(there);
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto('/en/orders', { waitUntil: 'networkidle' }); // open from the beginning, for whoever has no orders
  await expect(page.getByLabel('Order number')).toBeVisible();
  expect(await place(page)).toBe(0);
});

test('the browser knows how high the bar is: what has the focus never stands behind it', async ({ page }) => {
  await kept(page, [{ slug: 'the-evening-box' }]);
  for (const [path, width] of [
    [EVENING, 390],
    [EVENING, 1440],
    ['/en/shop', 390],
    ['/en/checkout', 390],
  ] as const) {
    await page.setViewportSize({ width, height: 664 });
    await page.goto(path);
    await expect(page.locator('.bar')).toBeVisible();
    const free = await page.evaluate(() =>
      Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom),
    );
    expect(
      Math.abs(free - ((await page.locator('.bar').boundingBox())?.height ?? 0)),
      `${path}, ${width}`,
    ).toBeLessThan(1);
  }
});

test('it glides there, and for whoever asked for less movement it is there at once', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  for (const [reducedMotion, behavior] of [
    ['no-preference', 'smooth'],
    ['reduce', 'instant'],
  ] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto(EVENING, { waitUntil: 'networkidle' });
    // What the browser is asked for: whether it really glides is a setting of the device
    const asked = await gift(page).evaluate(async (summary: HTMLElement) => {
      let options: unknown;
      const real = summary.scrollIntoView;
      summary.scrollIntoView = (how) => {
        options = how;
        real.call(summary, how);
      };
      summary.click();
      for (let n = 0; n < 5; n++) await new Promise((next) => requestAnimationFrame(next));
      return options;
    });
    expect(asked).toEqual({ behavior });
    await seen(page, gift(page), plaque(page));
  }
});
