import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import type { Order } from '../../src/generated/prisma/client';
import { db, waitingOrder } from './database';
import { openSlowly } from './slow';
import { stateOf } from './team';

// Finding an order among all: words, days, places and sorting, on a phone and at a desk

test.use({ storageState: stateOf('staff') });
const mine: string[] = [];
test.afterAll(async () => {
  await db.order.deleteMany({ where: { contactEmail: { in: mine } } });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
  await db.$disconnect();
});

const HOUR = 3_600_000;
const hours = (n: number) => new Date(Date.now() + n * HOUR);

/** Three orders of somebody whom nobody else has. By total: the second, the third, the first. */
async function three() {
  const word = randomUUID().slice(0, 8);
  const cash = { contactName: `Zayn ${word}`, paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;
  const given: Parameters<typeof waitingOrder>[0][] = [
    { ...cash, status: 'NEW', placedAt: hours(-1), totalFils: 10_000 },
    { ...cash, status: 'PREPARING', placedAt: hours(-50), totalFils: 30_000, emirate: 'SHARJAH' },
    {
      ...cash,
      status: 'DELIVERED',
      placedAt: hours(-24 * 40),
      dueFrom: hours(-24 * 39),
      dueUntil: hours(-24 * 39 + 3),
      deliveredAt: hours(-24 * 39 + 2),
      totalFils: 20_000,
    },
  ];
  const orders: Order[] = [];
  for (const one of given) orders.push(await waitingOrder(one));
  mine.push(...orders.map(({ contactEmail }) => contactEmail));
  const [first, second, third] = orders.map(({ number }) => String(number)) as [string, string, string];
  return { word, first, second, third };
}
const rows = (page: Page) => page.locator('tbody td:nth-child(3) bdi');
const field = (page: Page) => page.getByRole('searchbox', { name: 'Search' });
const line = (page: Page) => page.getByRole('status').filter({ hasText: /order/i });
async function look(page: Page, words: string) {
  await field(page).fill(words);
  await field(page).press('Enter');
}

test('words in any order, the newest first, and "Show all" leads back to all of them', async ({ page }) => {
  const { word, first, second, third } = await three();
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  await expect(line(page).first()).toHaveText(/orders, those to make first$/);
  await look(page, `${word}  zayn`);
  await expect(rows(page)).toHaveText([first, second, third]);
  await expect(line(page).first()).toHaveText(`3 orders for “\u2068${word}  zayn\u2069”, newest first`);
  await page.getByRole('link', { name: 'Show all' }).first().click();
  await expect(page).toHaveURL('/en/admin/orders');
  await expect(field(page)).toHaveValue('');
  await expect(rows(page).nth(3)).toBeVisible();

  await page.goBack(); // what was looked for is there again, in the field too
  await expect(rows(page)).toHaveText([first, second, third]);
  await expect(field(page)).toHaveValue(`${word}  zayn`);
  await page.getByRole('navigation', { name: 'Orders' }).getByRole('link', { name: 'Preparing' }).click();
  await expect(rows(page)).toHaveText([second]);
  await page.getByRole('link', { name: 'Search all orders' }).first().click(); // the words stay
  await expect(rows(page)).toHaveText([first, second, third]);
  await expect(field(page)).toHaveValue(`${word}  zayn`);
});

test('new words look among all orders, whatever tab is open, and keep the days', async ({ page }) => {
  const { word, first, second, third } = await three();
  await page.goto('/en/admin/orders?tab=new', { waitUntil: 'networkidle' });
  await expect(line(page).first()).toHaveText(/orders?, earliest due first$/);
  await look(page, word);
  await expect(rows(page)).toHaveText([first, second, third]);
  await expect(page).toHaveURL(`/en/admin/orders?q=${word}`);
  await expect(page.getByRole('link', { name: 'Show all' }).first()).toBeVisible();

  await page.goto(`/en/admin/orders?tab=cancelled&date=placed-7`, { waitUntil: 'networkidle' });
  await look(page, word);
  await expect(rows(page)).toHaveText([first, second]);
  await page.getByRole('navigation', { name: 'Orders' }).getByRole('link', { name: 'Cancelled' }).click();
  await expect(page.locator('main')).toContainText('No orders fit.');
  await look(page, word); // the same words: the tab is meant
  await expect(page).toHaveURL(/tab=cancelled/);
  await page.getByRole('link', { name: 'Search all orders' }).first().click();
  await expect(rows(page)).toHaveText([first, second, third]);
});

test('the chosen tab is in sight, whoever has chosen it', async ({ page }) => {
  const chosen = page.locator('.tabs [aria-current]');
  await page.goto('/en/admin/orders?tab=cancelled', { waitUntil: 'networkidle' });
  await expect(chosen).toHaveText('Cancelled');
  await expect(chosen).toBeInViewport({ ratio: 0.95 }); // not 1: half a pixel may be missing
  await look(page, 'nobody');
  await expect(chosen).toHaveText('All');
  await expect(chosen).toBeInViewport({ ratio: 0.95 });
});

test.describe('for the owner, who alone has the dashboard and the tabs of the settings', () => {
  test.use({ storageState: stateOf('owner'), viewport: { width: 320, height: 568 } }); // where the shorter rows do not fit either
  for (const [address, name] of [
    ['?period=all', 'All'],
    ['/settings/me', 'You and this device'],
  ] as const) {
    test(`the chosen tab is in sight: ${name}`, async ({ page }) => {
      await page.goto(`/en/admin${address}`, { waitUntil: 'networkidle' });
      const chosen = page.locator('.tabs [aria-current]');
      await expect(chosen).toHaveText(name);
      await expect(chosen).toBeInViewport({ ratio: 0.95 });
    });
  }
});

test('a row names who receives it, if that is somebody else and nobody picks it up', async ({ page }) => {
  const word = randomUUID().slice(0, 8);
  const branch = await db.branch.findFirstOrThrow({ orderBy: { position: 'asc' } });
  const pickup = { branchId: branch.id, emirate: null, area: null, addressLine: null, deliveryFeeFils: 0 };
  const given = [
    { recipientName: `Lina ${word}` },
    { recipientName: `ZAYN ${word}` },
    { recipientName: `Lina ${word}`, ...pickup },
  ];
  for (const [n, one] of given.entries())
    mine.push((await waitingOrder({ contactName: `Zayn ${word}`, placedAt: hours(-n), ...one })).contactEmail);
  await page.goto(`/en/admin/orders?q=${word}`, { waitUntil: 'networkidle' });
  await expect(page.locator('tbody td:nth-child(3) small')).toHaveText([
    `for \u2068Lina ${word}\u2069, Dubai`,
    'Dubai',
    `Pickup, ${branch.nameEn}`,
  ]);
});

test('at a desk the headings sort, turn round, and lead back', async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 0) < 700, 'a phone has no headings');
  const { word, first, second, third } = await three();
  await page.goto(`/en/admin/orders?q=${word}`, { waitUntil: 'networkidle' });
  const heading = (name: string) => page.getByRole('columnheader', { name });
  const press = (name: string) => heading(name).getByRole('link').click();
  await expect(heading('Placed')).toHaveAttribute('aria-sort', 'descending');
  await press('Total');
  await expect(rows(page)).toHaveText([second, third, first]);
  await expect(heading('Total')).toHaveAttribute('aria-sort', 'descending');
  await expect(heading('Placed')).not.toHaveAttribute('aria-sort');
  await press('Total');
  await expect(rows(page)).toHaveText([first, third, second]);
  await expect(heading('Total')).toHaveAttribute('aria-sort', 'ascending');
  await press('Total');
  await expect(rows(page)).toHaveText([first, second, third]);
  await expect(page).toHaveURL(`/en/admin/orders?q=${word}`);
  await press('Delivered');
  await expect(rows(page)).toHaveText([third, first, second]); // what has not arrived stands below
});

test('on a phone one button opens what sorts and filters, right below it', async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 0) >= 700, 'wide screens have headings');
  const { word, first, second, third } = await three();
  await page.goto(`/en/admin/orders?q=${word}`, { waitUntil: 'networkidle' });
  const open = page.getByRole('button', { name: 'Sort and filter' });
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByLabel('Sort by')).toBeHidden();
  await open.click();
  const [button, date] = [await open.boundingBox(), await page.getByLabel('Date').boundingBox()];
  expect(date?.y).toBeGreaterThan((button?.y ?? 0) + (button?.height ?? 0));
  await expect(page.getByLabel('Sort by').locator('option:checked')).toHaveText('Newest first');
  await page.getByLabel('Sort by').selectOption('Highest total first');
  await expect(rows(page)).toHaveText([second, third, first]);
  await expect(page).toHaveURL(/[?&]sort=total/);
  await page.reload(); // open at once, because something is set
  await expect(page.getByLabel('Sort by')).toHaveValue('total');
  await expect(rows(page)).toHaveText([second, third, first]);
});

test('days and places count as soon as they are chosen, alone and together', async ({ page, viewport }) => {
  await page.addInitScript(() => Reflect.deleteProperty(URLSearchParams.prototype, 'size')); // as on an iPhone with iOS 16
  const { word, first, second } = await three();
  await page.goto(`/en/admin/orders?q=${word}`, { waitUntil: 'networkidle' });
  if ((viewport?.width ?? 0) < 700) await page.getByRole('button', { name: 'Sort and filter' }).click();
  const [date, place] = [page.getByLabel('Date'), page.getByLabel('Goes to')];
  await date.focus();
  await date.selectOption('Placed, 7 days');
  await expect(rows(page)).toHaveText([first, second]);
  await expect(date).toBeFocused(); // the keyboard goes on from here
  await place.selectOption('Sharjah');
  await expect(rows(page)).toHaveText([second]);
  await expect(date).toHaveValue('placed-7');
  await date.selectOption('Placed today');
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('main')).toContainText('No orders fit.');
  await page.goBack();
  await expect(rows(page)).toHaveText([second]);
  await expect(date).toHaveValue('placed-7');
  await place.selectOption('Everywhere');
  await expect(rows(page)).toHaveText([first, second]);
});

test('all that is typed and chosen before the page has started counts together', async ({ page }) => {
  const { word, second } = await three();
  const arrive = await openSlowly(page, '/en/admin/orders?sort=total'); // open at once on a phone, something is set
  await field(page).fill(word);
  await page.getByLabel('Date').selectOption('Placed, 7 days');
  await page.getByLabel('Goes to').selectOption('Sharjah');
  await arrive();
  await expect(rows(page)).toHaveText([second]);
  const asked = Object.fromEntries(new URL(page.url()).searchParams);
  expect(asked).toEqual({ q: word, date: 'placed-7', place: 'SHARJAH', sort: 'total' });
});

test('all orders of one client stay when they are filtered, whoever types looks among all', async ({
  page,
  viewport,
}) => {
  const { word, first } = await three();
  const { customerId } = await db.order.findUniqueOrThrow({ where: { number: Number(first) } });
  await page.goto(`/en/admin/orders?client=${customerId}`, { waitUntil: 'networkidle' });
  await expect(rows(page)).toHaveText([first]);
  if ((viewport?.width ?? 0) < 700) await page.getByRole('button', { name: 'Sort and filter' }).click();
  await page.getByLabel('Goes to').selectOption('Sharjah');
  await expect(rows(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`client=${customerId}`));
  await page.getByLabel('Goes to').selectOption('Dubai');
  await expect(rows(page)).toHaveText([first]);
  await look(page, word);
  await expect(rows(page)).toHaveCount(2); // the first and the third go to Dubai
});

test('the search works before the page has started, and without it', async ({ browser, baseURL }) => {
  const { word, first, second, third } = await three();
  const context = await browser.newContext({ baseURL, storageState: stateOf('staff'), javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/en/admin/orders?tab=new');
  await look(page, word);
  await expect(rows(page)).toHaveText([first]); // the tab stays
  await page.getByRole('navigation', { name: 'Orders' }).getByRole('link', { name: 'All' }).click();
  await expect(rows(page)).toHaveText([first, second, third]);
  await context.close();
});
