import { expect, type Page, test } from '@playwright/test';

const tiles = (page: Page) => page.locator('#all li');
const tile = (page: Page, name: string) => tiles(page).filter({ has: page.getByRole('link', { name, exact: true }) });
const live = (page: Page) => page.locator('#all li[data-live] h3');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 901;

/** How strongly the liquid of a tile is seen, and whether it has been painted. */
const ground = (page: Page, name: string) =>
  tile(page, name)
    .locator('canvas')
    .evaluate((canvas) => ({ opacity: getComputedStyle(canvas).opacity, painted: 'painted' in canvas.dataset }));

test('all six stand there, those of the stage first, each with its price and one note at most', async ({ page }) => {
  await page.goto('/en');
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
  await page.goto('/ar?at=20', { waitUntil: 'networkidle' }); // before that the page would write its own name again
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
  await page.goto('/en');
  await tile(page, 'The Garden Box').click({ position: { x: 4, y: 4 } });
  await expect(page).toHaveURL(/\/en\/shop\/the-garden-box$/);
  await page.goto('/en');
  await tile(page, 'Raspberry and rose').getByText('Only 3 boxes left').click({ force: true }); // whatever lies there
  await expect(page).toHaveURL(/\/en\/shop\/raspberry-and-rose$/);
  await page.goto('/en');
  await tile(page, 'Pistachio and orange blossom').locator('s').click({ force: true });
  await expect(page).toHaveURL(/\/en\/shop\/pistachio-and-orange-blossom$/);
});

test('"Chocolates" shows the title of the grid, also below the line that says "No connection"', async ({
  page,
  context,
}) => {
  await page.goto('/en');
  const title = page.locator('#all h2');
  const free = async () => {
    const [bar, words] = [await page.locator('.header').boundingBox(), await title.boundingBox()];
    return (words?.y ?? 0) - (bar?.height ?? 0); // it may have moved away, but comes back with the next step up
  };
  const jump = async () => {
    for (const hash of ['', '#all']) {
      await page.evaluate((to) => {
        location.hash = to;
      }, hash);
    }
  };
  await jump();
  await expect.poll(free).toBeGreaterThan(0);
  await context.setOffline(true);
  await expect(page.locator('.offline')).toBeVisible();
  await jump();
  await expect.poll(free).toBeGreaterThan(0);
});

test('with the mouse or the keyboard a tile comes alive, and only this one', async ({ page }) => {
  test.skip(isPhone(page), 'nothing hovers there');
  await page.goto('/en');
  await expect(page.locator('.stage canvas[data-painted]')).toHaveCount(1); // now the page listens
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
  await expect(live(page)).toHaveCount(0); // the grid is still below the stage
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
  const link = tile(page, 'The Rose Box').getByRole('link');
  await link.focus();
  await expect.poll(() => ground(page, 'The Rose Box')).toEqual({ opacity: '1', painted: true });
});

test('what is in a box, where it goes and what that costs, in the language of the page', async ({ page }) => {
  await page.goto('/en');
  await expect(page.getByText(/^Every box holds 15 pieces\..* in Dubai, Sharjah,? and Ajman\.$/)).toBeVisible();
  await expect(page.getByText(/^Delivery costs AED 30.*With 4 items or more it is free\.$/)).toBeVisible();
  await expect(page.getByText('You can also pick up your order at a branch, without a fee.')).toBeVisible();
  await page.goto('/ar');
  await expect(page.getByText(/إلى بابك في دبي والشارقة وعجمان\.$/)).toBeVisible();
});
