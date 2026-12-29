import { expect, type Page, test } from '@playwright/test';
import type { Order } from '../../src/generated/prisma/client';
import { db, waitingOrder } from './database';
import { stateOf } from './team';

// The order desk: one order from the list to "delivered", and two people at the same one

test.use({ storageState: stateOf('staff') });
const mine: string[] = [];
test.afterAll(async () => {
  await db.order.deleteMany({ where: { contactEmail: { in: mine } } });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
  await db.$disconnect();
});

const HOUR = 3_600_000;
const hours = (n: number) => new Date(Date.now() + n * HOUR);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const read = ({ id }: Order) => db.order.findUniqueOrThrow({ where: { id }, include: { events: true } });
const history = (page: Page) => page.locator('.details ol').last();

/** An order in cash for tomorrow with a name in chocolate and a card without words. */
async function given(data: Parameters<typeof waitingOrder>[0] = {}) {
  const card = { nameEn: 'Greeting card', nameAr: 'بطاقة تهنئة', unitPriceFils: 800, text: 'مبروك سارة' };
  const box = {
    nameEn: 'The Rose Box',
    nameAr: 'علبة الورد',
    quantity: 2,
    unitPriceFils: 15_500,
    lineTotalFils: 31_800,
  };
  const order = await waitingOrder({
    status: 'NEW',
    paymentMethod: 'CASH',
    paymentExpiresAt: null,
    dueFrom: hours(25),
    dueUntil: hours(28),
    driverNote: 'Ring twice',
    items: { create: [{ ...box, inscription: 'سارة', extras: { create: [card] } }] },
    events: { create: { type: 'STATUS', by: 'CUSTOMER', toStatus: 'NEW' } },
    payments: {},
    ...data,
  });
  mine.push(order.contactEmail);
  return order;
}
const open = async (page: Page, order: Order) => {
  await page.goto(`/en/admin/orders/${order.number}`, { waitUntil: 'networkidle' });
};

test('from the list to delivered, one large button after the other', async ({ page }) => {
  const order = await given();
  await page.goto(`/en/admin/orders?q=${order.number}`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: `Order ${order.number}` }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${order.number}\\?q=${order.number}$`)); // the way back keeps the search
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${order.number}`);

  const details = page.locator('.details');
  await expect(details).toContainText('2 × The Rose Box');
  for (const words of ['سارة', 'مبروك سارة', 'Ring twice'])
    await expect(details.getByText(words, { exact: true })).toBeVisible();
  await expect(details).toContainText('Collect in cash');
  await expect(details.getByRole('link', { name: 'Open the map' })).toHaveAttribute(
    'href',
    /^https:\/\/www\.google\.com\/maps/,
  );

  for (const step of ['Start preparing', 'Send out', 'Mark as delivered']) await button(page, step).click();
  await expect(details).toContainText('Payment received');
  await expect(details).not.toContainText('Collect in cash');
  expect(await read(order)).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
  await expect(history(page).getByRole('listitem').first()).toContainText('On the way → Delivered');
});

test('two people at one order: the second one reads who was faster, and nothing happens twice', async ({
  page,
  context,
}) => {
  const order = await given();
  const other = await context.newPage();
  await Promise.all([open(page, order), open(other, order)]);
  await button(page, 'Start preparing').click();
  await expect(button(page, 'Send out')).toBeVisible();
  await button(other, 'Start preparing').click();
  await expect(other.getByRole('alert').filter({ hasText: 'changed this at' })).toBeVisible();
  await expect(button(other, 'Send out')).toBeVisible();
  expect((await read(order)).events).toHaveLength(2);
});

test('back from "On the way" asks for a time, and cancelling says what it brings with it', async ({ page }) => {
  const order = await given({ status: 'OUT_FOR_DELIVERY', dueFrom: hours(-5), dueUntil: hours(-2) });
  await open(page, order);
  await expect(page.locator('.details').getByText('late', { exact: true })).toBeVisible();
  const question = page.getByRole('dialog');
  const ask = async (status: string) => {
    await button(page, 'Change status').click();
    await question.getByRole('radio', { name: status }).check();
  };
  await ask('Preparing');
  await expect(question.getByRole('combobox')).toHaveCount(2);
  await question.getByLabel('Note').fill('Nobody was at home');
  await question.getByRole('button', { name: 'Change status' }).click();
  await expect(question).toHaveCount(0);
  const moved = await read(order);
  expect(moved.status).toBe('PREPARING');
  expect(moved.dueUntil.getTime()).toBeGreaterThan(Date.now());
  await expect(history(page)).toContainText('Nobody was at home');

  await ask('Cancelled');
  await expect(question).toContainText('The chocolates go back into stock.');
  await expect(question.getByRole('combobox')).toHaveCount(0);
  await question.getByRole('button', { name: 'Leave it' }).click();
  expect((await read(order)).status).toBe('PREPARING');
});

test('a pickup shows its branch instead of an address, in its own words', async ({ page }) => {
  const branch = await db.branch.findFirstOrThrow({ orderBy: { position: 'asc' } });
  const nobody = { emirate: null, area: null, addressLine: null, driverNote: null };
  await open(page, await given({ ...nobody, branchId: branch.id, status: 'PREPARING' }));
  await expect(page.locator('.details').getByText(branch.nameEn, { exact: true })).toBeVisible();
  await button(page, 'Mark as ready').click();
  await expect(button(page, 'Mark as picked up')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveCount(0);
});

test('a note for the team stays with the team, and staff cannot give money back', async ({ page, browser }) => {
  const paid = { provider: 'demo', status: 'PAID' as const, amountFils: 31_800 };
  const payments = { create: [1, 2].map((n) => ({ ...paid, providerRef: `desk-${Date.now()}-${n}` })) };
  const order = await given({ paymentMethod: 'CARD', paymentStatus: 'PAID', status: 'CANCELLED', payments });
  await open(page, order);
  await page.getByLabel('Note for the team').fill('Call her first');
  await button(page, 'Add note').click();
  await expect(history(page)).toContainText('Call her first');
  await expect(page.getByLabel('Note for the team')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Mark as given back' })).toHaveCount(0);

  const asOwner = await browser.newPage({ storageState: stateOf('owner') });
  await open(asOwner, order);
  const giveBack = asOwner.getByRole('button', { name: 'Mark as given back' });
  await expect(giveBack).toHaveCount(2);
  await giveBack.first().click();
  await expect(giveBack).toHaveCount(1);
  await giveBack.click();
  await expect(giveBack).toHaveCount(0);
  expect((await read(order)).paymentStatus).toBe('REFUNDED');
  await asOwner.goto(`/en/orders/${order.token}`);
  await expect(asOwner.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(asOwner.getByText('Call her first')).toHaveCount(0);
  await asOwner.close();
});

test('on a phone the order stands alone and begins at its top, beside the list nothing moves', async ({ page }) => {
  const order = await given();
  const list = page.locator('.orders');
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  const link = page.getByRole('link', { name: `Order ${order.number}` });
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page.locator('.details')).toBeVisible();
  await expect(list).toBeHidden();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('link', { name: 'Back to orders' }).click();
  await expect(list).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await link.click();
  await expect(page.locator('.details')).toBeInViewport();
  await expect(list).toBeVisible();
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(2);
});
