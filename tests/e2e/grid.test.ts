import { expect, type Page, test } from '@playwright/test';

const ALL = '/en/shop/no-longer-there'; // the page of a chocolate that is gone shows all of them as tiles
const tiles = (page: Page) => page.locator('.tile');
const tile = (page: Page, name: string) => tiles(page).filter({ has: page.getByRole('link', { name, exact: true }) });
const live = (page: Page) => page.locator('.tile[data-live] h3');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 901;

/** How strongly the liquid of a tile is seen, and whether it has been painted. */
const ground = (page: Page, name: string) =>
  tile(page, name)
    .locator('canvas')
    .evaluate((canvas) => ({ opacity: getComputedStyle(canvas).opacity, painted: 'painted' in canvas.dataset }));

test('the first page shows every chocolate once: the boxes, then the two others, then the way to all', async ({
  page,
}) => {
  await page.goto('/en');
  await expect(page.locator('.word h2')).toHaveText([
    'The Evening Box',
    'The Rose Box',
    'The Garden Box',
    'The Saffron Box',
  ]);
  await expect(tiles(page).getByRole('heading')).toHaveText(['Raspberry and rose', 'Pistachio and orange blossom']);
  const all = page.getByRole('main').getByRole('link', { name: 'See all chocolates' });
  await expect(all).toHaveCount(1); // the button of the phone and the field of a wide screen are never there together
  await all.click();
  await expect(page).toHaveURL('/en/shop');
});

test('whoever has an old link sees all six, those of the stage first, each with its price and one note at most', async ({
  page,
}) => {
  await page.goto(ALL);
  await expect(tiles(page).getByRole('heading')).toHaveText([
    'The Evening Box',
    'The Rose Box',
    'The Garden Box',
    'The Saffron Box',
    'Raspberry and rose',
    'Pistachio and orange blossom',
  ]);
  await expect(tile(page, 'Raspberry and rose')).toContainText('Only 3 boxes left');
  await expect(tile(page, 'Pistachio and orange blossom')).toContainText(/AED 135.* was AED 150/);
  for (const one of await tiles(page).all()) {
    expect(await one.getByText(/^(New|Only|Most|Sold)/).count()).toBeLessThanOrEqual(1);
  }
  const heights = await tiles(page).evaluateAll((all) =>
    all.map((one) => Math.round(one.getBoundingClientRect().height)),
  );
  expect(new Set(heights).size).toBe(1);
});

test('a very long name makes its row higher, and never covers the chocolate', async ({ page }) => {
  await page.goto('/ar/shop/no-longer-there?at=20', { waitUntil: 'networkidle' }); // before, the page writes its own
  await tiles(page)
    .getByRole('link')
    .nth(3)
    .evaluate((link) => {
      link.textContent = 'فستق وزهر البرتقال وماء الورد من حديقة الجدة في رأس الخيمة';
    });
  const seen = await tiles(page).evaluateAll((all) =>
    all.map((tile) => {
      const { top, width, height } = tile.getBoundingClientRect();
      const name = tile.querySelector('h3')?.getBoundingClientRect();
      return { width: Math.round(width), height: Math.round(height), free: ((name?.top ?? 0) - top) / width };
    }),
  );
  expect(Math.min(...seen.map(({ free }) => free))).toBeGreaterThan(0.83); // above it stands the chocolate
  expect(new Set(seen.map(({ width }) => width)).size).toBe(1);
  expect(seen[3]?.height).toBe(seen[4 - (isPhone(page) ? 2 : 0)]?.height); // its neighbour
  if (isPhone(page)) expect(seen[3]?.height).toBeGreaterThan(seen[0]?.height ?? 0);
});

test('the whole tile leads to its chocolate, also at its edge, on a note and on the old price', async ({ page }) => {
  await page.goto(ALL);
  await tile(page, 'The Garden Box').click({ position: { x: 4, y: 4 } });
  await expect(page).toHaveURL(/\/en\/shop\/the-garden-box$/);
  await page.goto('/en');
  await tile(page, 'Raspberry and rose').getByText('Only 3 boxes left').click({ force: true }); // whatever lies there
  await expect(page).toHaveURL(/\/en\/shop\/raspberry-and-rose$/);
  await page.goto('/en');
  await tile(page, 'Pistachio and orange blossom').locator('s').click({ force: true });
  await expect(page).toHaveURL(/\/en\/shop\/pistachio-and-orange-blossom$/);
});

test('with the mouse or the keyboard a tile comes alive, and only this one', async ({ page }) => {
  test.skip(isPhone(page), 'nothing hovers there');
  await page.goto(ALL, { waitUntil: 'networkidle' }); // now the page listens
  await tile(page, 'The Rose Box').hover();
  await expect(live(page)).toHaveText(['The Rose Box']);
  await expect.poll(() => ground(page, 'The Rose Box')).toEqual({ opacity: '1', painted: true });
  expect(await ground(page, 'The Garden Box')).toEqual({ opacity: '0', painted: false });

  await page.mouse.move(5, 5);
  await expect(live(page)).toHaveCount(0);
  await expect.poll(async () => (await ground(page, 'The Rose Box')).opacity).toBe('0');
  await tile(page, 'The Garden Box').getByRole('link').focus();
  await expect(live(page)).toHaveText(['The Garden Box']);
  await page.keyboard.press('Tab');
  await expect(live(page)).toHaveText(['The Saffron Box']);
});

test('on a phone the row in the middle of the screen is alive', async ({ page }) => {
  test.skip(!isPhone(page), 'there it is the mouse');
  await page.goto('/en');
  await expect(live(page)).toHaveCount(0); // the tiles are still below the stage
  await page.goto(ALL);
  const middle = (name: string) =>
    tile(page, name).evaluate((tile) => {
      const { top, height } = tile.getBoundingClientRect();
      scrollBy({ top: top + height / 2 - innerHeight / 2, behavior: 'instant' });
    });
  await middle('The Garden Box');
  await expect(live(page)).toHaveText(['The Garden Box', 'The Saffron Box']);
  await expect.poll(() => ground(page, 'The Garden Box')).toEqual({ opacity: '1', painted: true });
  await middle('Raspberry and rose');
  await expect(live(page)).toHaveText(['Raspberry and rose', 'Pistachio and orange blossom']);
  await expect.poll(async () => (await ground(page, 'The Garden Box')).opacity).toBe('0');
});

test('where nothing may move, a tile that is reached shows its liquid as a still picture', async ({ page }) => {
  await page.goto('/en?at=20');
  const link = tile(page, 'Raspberry and rose').getByRole('link');
  await link.focus();
  await expect.poll(() => ground(page, 'Raspberry and rose')).toEqual({ opacity: '1', painted: true });
});

test('what is in a box, where it goes and what that costs, in the language of the page', async ({ page }) => {
  await page.goto('/en');
  await expect(page.getByText(/^Every box holds 15 pieces\..* in Dubai, Sharjah,? and Ajman\.$/)).toBeVisible();
  await expect(page.getByText(/^Delivery costs AED 30.*With 4 items or more it is free\.$/)).toBeVisible();
  await expect(page.getByText('You can also pick up your order at a branch, without a fee.')).toBeVisible();
  await page.goto('/ar');
  await expect(page.getByText(/إلى بابك في دبي والشارقة وعجمان\.$/)).toBeVisible();
});
