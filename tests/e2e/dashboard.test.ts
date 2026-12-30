import { expect, type Locator, test } from '@playwright/test';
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

test('the days and the words at the end add up to the numbers on top', async ({ page }) => {
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Last 90 days' }).click();
  await expect(page).toHaveURL('/en/admin?days=90');
  await expect(page.getByRole('link', { name: 'Last 90 days' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Show as table' }).click();
  await expect(page.locator('.chart')).toHaveCount(0);

  const top = page.locator('.figures > * > dt + dd');
  const [, sales, orders] = await amounts(top);
  const days = await amounts(page.getByRole('table').first().locator('td:last-child'));
  expect(days).toHaveLength(90);
  expect(sum(days)).toBeCloseTo(sales ?? 0, 2);
  const sold = page.locator('li:has(> b)').filter({ hasNotText: /Cancelled|Waiting/ });
  expect(sum(await amounts(sold.locator('b')))).toBe(orders);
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
    await page.locator('.tabs a').nth(1).click();
    await expect(page.locator('.plot > i')).toHaveCount(30);
    await expect(tip).toHaveCount(0);
  });

  test(`the box above the highest bar leaves the way to the table free, ${lang}`, async ({ page, isMobile }) => {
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

test('an email that was not sent leads to the place where it is sent again', async ({ page }) => {
  const failed = { type: 'NOTIFICATION', by: 'SYSTEM', message: 'received', failed: true } as const;
  const cash = { status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;
  const { number, contactEmail } = await waitingOrder({ ...cash, events: { create: failed } });
  mine.push(contactEmail);
  await page.goto('/en/admin', { waitUntil: 'networkidle' });
  const others = page.locator('section:has(.attention) summary');
  if (await others.count()) await others.click();
  const line = page.locator('.attention li').filter({ hasText: `Email for order ${number} was not sent` });
  await line.getByRole('link', { name: 'Open the order' }).click();
  await expect(page).toHaveURL(`/en/admin/orders/${number}#history`);
  await expect(page.getByRole('heading', { name: 'History' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /^Send again/ }).first()).toBeInViewport();
});
