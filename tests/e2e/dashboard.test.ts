import { expect, type Locator, type Page, test } from '@playwright/test';
import { db, waitingOrder } from './database';
import { stateOf } from './team';

// The first page of the owner. Other tests order at the same moment, so nothing here waits for a certain sum

test.use({ storageState: stateOf('owner') });
const mine: string[] = [];
test.afterAll(async () => {
  await db.order.deleteMany({ where: { contactEmail: { in: mine } } });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
});

/** What one sees. The words for screen readers stand before it. */
const amounts = (places: Locator) =>
  places.evaluateAll((all) =>
    all.map((el) => Number((el.querySelector('[aria-hidden]') ?? el).textContent.replaceAll(',', ''))),
  );
const sum = (numbers: number[]) => numbers.reduce((all, one) => all + one, 0);
const periods = (page: Page) => page.locator('.tabs a');
/** An order of the test's own, to be paid in cash. */
async function order(data: Parameters<typeof waitingOrder>[0]) {
  const cash = { status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;
  const { number, contactEmail } = await waitingOrder({ ...cash, ...data });
  mine.push(contactEmail);
  return number;
}

test('the days and the pieces add up to the numbers on top', async ({ page }) => {
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  await expect(periods(page).and(page.locator('[aria-current]'))).toHaveText('7 days');
  await page.getByRole('link', { name: '90 days', exact: true }).click();
  await expect(page).toHaveURL('/en/admin?period=90');
  await expect(periods(page).and(page.locator('[aria-current]'))).toHaveText('90 days');
  await page.locator('.sales').getByRole('button', { name: 'Show as table' }).click();
  await expect(page.locator('.chart')).toHaveCount(0);

  const [sales, orders] = await amounts(page.locator('.figures dt + dd'));
  const days = await amounts(page.getByRole('table').first().locator('td:last-child'));
  expect(days).toHaveLength(90);
  expect(sum(days)).toBeCloseTo(sales ?? 0, 2);
  expect(sum(await amounts(page.locator('.by-status b')))).toBe(orders);
  const pieces = await page
    .locator('.pieces > *')
    .evaluateAll((all) => all.map((piece) => Number(getComputedStyle(piece).flexGrow)));
  expect(sum(pieces)).toBe(orders);
});

test('every number leads to the list behind it', async ({ page, isMobile }) => {
  await page.goto('/en/admin?period=30', { waitUntil: 'networkidle' });
  const list = '/en/admin/orders?date=placed-30';
  const to = (place: Locator) => place.evaluateAll((all) => all.map((link) => link.getAttribute('href')));
  expect(await to(page.locator('.figures a'))).toEqual([
    `${list}&sort=total`,
    list,
    `${list}&sort=total`,
    '/en/admin/clients',
  ]);
  // A status without orders leads nowhere
  const rows = await to(page.locator('.by-status li a'));
  expect(rows).toHaveLength(await page.locator('.pieces > *').count());
  for (const row of rows)
    expect(row).toMatch(/^\/en\/admin\/orders\?tab=(done|out|preparing|new|waiting|cancelled)&date=placed-30$/);
  expect((await to(page.locator('.by-item li a'))).every((path) => path?.startsWith('/en/admin/items/'))).toBe(true);

  // Not only the word: the whole card and the whole row
  const press = async (place: Locator, position: { x: number; y: number }) => {
    await (isMobile ? place.tap({ position }) : place.click({ position }));
  };
  await press(page.locator('.figures > div').nth(1), { x: 5, y: 5 });
  await expect(page).toHaveURL(list);
  await page.goBack();
  await press(page.locator('.by-status li:has(a)').first(), { x: 5, y: 5 });
  await expect(page).toHaveURL(rows[0] ?? '');
});

test('what waits for its payment has a list too, and a tab as long as there is something', async ({ page }) => {
  const { number, contactEmail } = await waitingOrder();
  mine.push(contactEmail);
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  await page.locator('.by-status').getByRole('link', { name: 'Waiting for payment' }).click();
  await expect(page).toHaveURL('/en/admin/orders?tab=waiting&date=placed-7');
  await expect(page.locator(`#order-${number}`)).toContainText('Waiting for payment');
  const tab = page.getByRole('navigation', { name: 'Orders' }).getByRole('link', { name: 'Waiting for payment' });
  await expect(tab).toHaveAttribute('aria-current', 'page');
  await page.goto('/en/admin/orders');
  await expect(tab).toContainText(/\d/);
});

test('"All" is the list without a day, and what nobody has made up is the last 7 days', async ({ page }) => {
  await page.goto('/en/admin?period=all', { waitUntil: 'networkidle' });
  await expect(page.locator('.figures a').nth(1)).toHaveAttribute('href', '/en/admin/orders');
  await page.goto('/en/admin?period=8&period=today', { waitUntil: 'networkidle' });
  await expect(page.locator('.plot > i')).toHaveCount(7);
});

for (const lang of ['en', 'ar'] as const) {
  test(`the chart answers a finger, a mouse and the keyboard, ${lang}`, async ({ page, isMobile }) => {
    await page.goto(`/${lang}/admin`, { waitUntil: 'networkidle' });
    const [plot, tip, keys] = [page.locator('.plot'), page.locator('.tip'), page.getByRole('slider')];
    await plot.scrollIntoViewIfNeeded();
    const width = (await plot.boundingBox())?.width ?? 0;
    /** Time runs from the start side: from the right in Arabic. */
    const point = async (way: number) => {
      const position = { x: width * (lang === 'ar' ? 1 - way : way), y: 100 };
      await (isMobile ? plot.tap({ position }) : plot.hover({ position }));
      return tip.innerText();
    };
    await expect(tip).toHaveCount(0);
    const [first, last] = [await point(0.03), await point(0.97)];
    expect(first).not.toBe(last);

    await keys.focus();
    await expect(tip).toHaveText(last, { useInnerText: true });
    await page.keyboard.press('Home');
    await expect(tip).toHaveText(first, { useInnerText: true });
    await page.keyboard.press('ArrowUp'); // left and right are mirrored in Arabic, but not in every browser
    await expect(keys).toHaveValue('1');
    await keys.blur();
    await expect(tip).toHaveCount(0);

    // What was pointed at belonged to the days before
    await point(0.97);
    await periods(page).nth(2).click();
    await expect(page.locator('.plot > i')).toHaveCount(30);
    await expect(tip).toHaveCount(0);
  });

  test(`the box above the highest bar leaves the way to the table free, ${lang}`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/${lang}/admin`, { waitUntil: 'networkidle' });
    const bars = page.locator('.plot > i');
    const heights = await bars.evaluateAll((all) =>
      all.map((bar) => Number.parseFloat(getComputedStyle(bar, '::before').height)),
    );
    const highest = bars.nth(heights.indexOf(Math.max(...heights)));
    const force = true; // the field for the keyboard lies above the bars and lets everything through
    await (isMobile ? highest.tap({ force }) : highest.hover({ force }));
    const box = await page.locator('.tip').boundingBox();
    const table = await page.locator('section:has(.chart) button.text-link').boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual((table?.y ?? 0) + (table?.height ?? 0));
  });
}

/** What moved after another period was chosen, and for how many milliseconds. */
async function movedBy(page: Page) {
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    const moves: Record<string, number> = {};
    Object.assign(window, { moves });
    document.addEventListener('transitionend', ({ target, propertyName, elapsedTime }) => {
      if (!(target instanceof Element) || !target.closest('.cards')) return;
      moves[target.matches('.pieces') ? 'pieces' : propertyName] = elapsedTime * 1000;
    });
  });
  await periods(page).nth(2).click();
  const moves = () => page.evaluate(() => (window as { moves?: Record<string, number> }).moves ?? {});
  await expect
    .poll(async () => Object.keys(await moves()))
    .toEqual(expect.arrayContaining(['height', 'width', 'pieces', 'opacity']));
  return moves();
}

test('the bars of another time grow in half a second, and not for whoever wants no movement', async ({ page }) => {
  expect(await movedBy(page)).toMatchObject({ height: 500, width: 500, pieces: 500, opacity: 250 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const duration of Object.values(await movedBy(page))) expect(duration).toBeLessThan(1);
});

test('while the figures of another time are on their way these step back, and stay for whoever wants no movement', async ({
  page,
}) => {
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  let [arrived, arrives] = [Promise.resolve(), () => {}];
  await page.route(/_rsc=/, async (route) => {
    await arrived;
    await route.continue();
  });
  const press = async (n: number) => {
    arrived = new Promise((done) => {
      arrives = done;
    });
    await periods(page).nth(n).click();
    await expect(page.locator('.tabs .progress')).toBeVisible();
  };
  const seen = () => page.locator('.cards').evaluate((cards) => getComputedStyle(cards).opacity);
  await press(2);
  await expect.poll(seen).toBe('0.4');
  arrives();
  await expect(periods(page).nth(2)).toHaveAttribute('aria-current', 'page');
  await expect.poll(seen).toBe('1');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await press(1);
  await page.waitForTimeout(500);
  expect(await seen()).toBe('1');
  arrives();
  await expect(periods(page).nth(1)).toHaveAttribute('aria-current', 'page');
});

test('orders that are late stand first and lead to those orders', async ({ page }) => {
  const over = { dueFrom: new Date(Date.now() - 7_200_000), dueUntil: new Date(Date.now() - 3_600_000) };
  await Promise.all([order(over), order({ ...over, status: 'OUT_FOR_DELIVERY' })]);
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  const line = page.locator('.attention li').first();
  await expect(line).toContainText(/^\d+ orders are late/);
  await expect(line.getByRole('link', { name: 'Show them' })).toHaveAttribute('href', '/en/admin/orders?date=late');
});

test('an email that was not sent leads to the place where it is sent again', async ({ page }) => {
  const failed = { type: 'NOTIFICATION', by: 'SYSTEM', message: 'received', failed: true } as const;
  const number = await order({ events: { create: failed } });
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  const others = page.locator('section:has(.attention) summary');
  if (await others.count()) await others.click();
  const line = page.locator('.attention li').filter({ hasText: `Email for order ${number} was not sent` });
  await line.getByRole('link', { name: 'Open the order' }).click();
  await expect(page).toHaveURL(`/en/admin/orders/${number}#history`);
  await expect(page.getByRole('heading', { name: 'History' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /^Send again/ }).first()).toBeInViewport();
});
