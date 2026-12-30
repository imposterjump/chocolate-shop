import { expect, type Page, test } from '@playwright/test';
import type { Order } from '../../src/generated/prisma/client';
import { db, waitingOrder } from './database';

// The card page of the demonstration. Every test has an order of its own, so they can run at the same time

const mine: string[] = [];
test.afterAll(async () => {
  const where = { contactEmail: { in: mine } };
  await db.order.deleteMany({ where });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
  await db.$disconnect();
});

const number = (page: Page) => page.locator('.card .input').first();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const refusal = (page: Page) => page.locator('.bar [role=alert]');
const read = ({ id }: Order) => db.order.findUniqueOrThrow({ where: { id }, include: { payments: true } });
const pageOf = ({ token }: Order) => `/en/orders/${token}`;

/** The card page of a new order. */
async function open(page: Page, data: Parameters<typeof waitingOrder>[0] = {}) {
  const order = await waitingOrder(data);
  mine.push(order.contactEmail);
  await page.goto(`/en/checkout/pay/${order.token}`, { waitUntil: 'networkidle' }); // it listens now
  return order;
}

test('paid: no digit of the card leaves the browser', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  const order = await open(page);
  await expect(page.getByRole('main')).toContainText('Demonstration. No real payment is made.');
  await expect(page.getByRole('main')).toContainText(`Order ${order.number}. Your chocolates are held for you until`);
  await expect(number(page)).toHaveValue('4242 4242 4242 4242');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[name=referrer]')).toHaveAttribute('content', 'no-referrer');
  await button(page, 'Pay').dblclick();
  await expect(page).toHaveURL(pageOf(order));
  expect(await read(order)).toMatchObject({ status: 'NEW', paymentStatus: 'PAID', payments: [{ status: 'PAID' }] });
  expect(sent.filter((words) => /4242|12 \/ 30|12%20/.test(words))).toEqual([]);

  // Paid already: there is nothing to do here any more
  await page.goto(`/en/checkout/pay/${order.token}`);
  await expect(page).toHaveURL(pageOf(order));
});

test('declined: nothing is lost, and another card pays', async ({ page, isMobile }) => {
  const order = await open(page);
  await number(page).fill('٤٠٠٠000000000002');
  await expect(number(page)).toHaveValue('4000 0000 0000 0002');
  await button(page, 'Pay').click();
  await expect(refusal(page)).toHaveText('Your bank declined the card. Nothing was charged.');
  const [cash, bar] = [button(page, 'Pay in cash instead'), page.locator('.bar')];
  const bottom = async (part: typeof bar) => (await part.boundingBox())?.y ?? 0;
  if (isMobile) await expect.poll(async () => (await bottom(bar)) - (await bottom(cash))).toBeGreaterThan(24); // not behind it
  expect(await read(order)).toMatchObject({ status: 'AWAITING_PAYMENT', payments: [{ status: 'FAILED' }] });
  await page.reload(); // it is still known
  await button(page, 'Try another card').click();
  await expect(refusal(page)).toHaveCount(0);
  await expect(number(page)).toBeFocused();
  await expect(number(page)).toHaveValue('');
  await button(page, 'Pay').click();
  await expect(page.locator('.card')).toContainText('Only two test cards work here');
  await expect(number(page)).toBeFocused();
  await number(page).fill('4242424242424242');
  await button(page, 'Pay').click();
  await expect(page).toHaveURL(pageOf(order));
  expect(await read(order)).toMatchObject({ status: 'NEW', paymentStatus: 'PAID', payments: [{ status: 'PAID' }] });
});

test('in cash instead, but not with three open cash orders', async ({ page, isMobile }) => {
  const order = await open(page);
  await button(page, 'Pay in cash instead').click();
  await expect(page).toHaveURL(pageOf(order));
  expect(await read(order)).toMatchObject({ status: 'NEW', paymentMethod: 'CASH', paymentStatus: 'UNPAID' });

  const { contactPhone } = order;
  for (const _ of [1, 2]) {
    const open = await waitingOrder({ status: 'NEW', paymentMethod: 'CASH', contactPhone });
    mine.push(open.contactEmail);
  }
  const fourth = await open(page, { contactPhone });
  await button(page, 'Pay in cash instead').click();
  await expect(refusal(page)).toContainText('You already have three open cash orders.');
  const call = refusal(page).getByRole('link', { name: /^call us/ });
  await expect(call).toHaveAttribute('href', 'tel:+97140000000');
  await expect(call.getByText('+971 4 000 0000')).toBeVisible({ visible: !isMobile }); // nobody presses a call there
  await button(page, 'Pay').click();
  await expect(page).toHaveURL(pageOf(fourth));
});

test('the time is over, before it is opened and while it is open', async ({ page }) => {
  const late = await open(page, { paymentExpiresAt: new Date(Date.now() - 1000) });
  await expect(page.getByRole('main')).toContainText('The 30 minutes are over');
  await expect(page.getByRole('main').getByRole('link', { name: 'Back to cart' })).toHaveAttribute('href', '/en/cart');
  await expect(button(page, 'Pay')).toHaveCount(0);
  expect(await read(late)).toMatchObject({ status: 'CANCELLED' });

  const order = await open(page, { paymentExpiresAt: new Date(Date.now() + 4000) });
  await expect(button(page, 'Pay')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('The 30 minutes are over', { timeout: 10_000 });
  expect(await read(order)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'UNPAID' });
});

test('no answer after pressing: the shop is asked, nothing is paid twice', async ({ page }) => {
  const order = await open(page);
  let paid = 0;
  await page.route('**/checkout/pay/**', async (route) => {
    if (!route.request().postData()?.includes('PAID')) return route.continue();
    paid++;
    await route.fetch();
    await route.abort();
  });
  await button(page, 'Pay').click();
  await expect(refusal(page)).toHaveText('We are checking your payment.');
  await expect(page).toHaveURL(pageOf(order), { timeout: 10_000 });
  expect(paid).toBe(1);
  expect(await read(order)).toMatchObject({ paymentStatus: 'PAID', payments: [{ status: 'PAID' }] });
});

test('silence after pressing: the page speaks, and after two minutes the order page knows more', async ({ page }) => {
  await page.clock.install();
  const order = await open(page);
  await page.route('**/checkout/pay/**', (route) => route.request().method() === 'POST' || route.continue()); // never an answer
  await button(page, 'Pay').click();
  await page.clock.fastForward(16_000);
  await expect(refusal(page)).toHaveText('We are checking your payment.');
  await page.waitForTimeout(500); // its two minutes begin a moment after the words
  await page.clock.fastForward(100_000);
  await expect(refusal(page)).toHaveText('We are checking your payment.');
  await page.clock.fastForward(121_000);
  await expect(page).toHaveURL(pageOf(order));
});

test('in Arabic: refused in Arabic, and on to the order in Arabic', async ({ page }) => {
  const order = await open(page);
  await page.goto(`/ar/checkout/pay/${order.token}`, { waitUntil: 'networkidle' });
  await number(page).fill('4000000000000002');
  await button(page, 'ادفع').click();
  await expect(refusal(page)).toContainText('رفض البنك');
  await button(page, 'جرّب بطاقة أخرى').click();
  await number(page).fill('4242424242424242');
  await button(page, 'ادفع').click();
  await expect(page).toHaveURL(`/ar/orders/${order.token}`);
});

test('an unknown address says nothing about any order', async ({ page }) => {
  const answer = await page.goto('/en/checkout/pay/00000000-0000-0000-0000-000000000000');
  expect(answer?.status()).toBe(404);
});
