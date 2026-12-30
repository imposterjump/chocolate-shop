import { expect, type Page, test } from '@playwright/test';
import { forgetCustomers, signedIn } from './customer';
import { db, waitingOrder } from './database';
import { stateOf } from './team';

// "My orders" of a guest: the page, and the quiet row on the landing page. Every test has orders of its own

const made: string[] = [];
test.afterAll(async () => {
  const where = { contactEmail: { in: made } };
  await db.order.deleteMany({ where });
  await db.customer.deleteMany({ where: { email: { in: made } } });
  await forgetCustomers();
  await db.$disconnect();
});

type Data = NonNullable<Parameters<typeof waitingOrder>[0]>;
async function given(data: Data = {}) {
  const order = await waitingOrder({
    status: 'NEW',
    paymentMethod: 'CASH',
    paymentExpiresAt: null,
    payments: {},
    ...data,
  });
  made.push(order.contactEmail);
  return order;
}
const DAY = 24 * 3_600_000;
const due = (days: number) => ({
  dueFrom: new Date(Date.now() + days * DAY),
  dueUntil: new Date(Date.now() + days * DAY + 3_600_000),
});
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 901;
const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });
const row = (page: Page) => page.locator('.shelf .mine');

/** This device has placed them, or found them with their number. */
async function knows(page: Page, baseURL: string | undefined, orders: { token: string }[]) {
  const value = orders.map(({ token }) => token).join('.');
  await page.context().addCookies([{ name: 'orders', value, url: baseURL ?? '', httpOnly: true, sameSite: 'Lax' }]);
}

test('found with number and email, with Arabic digits too. A wrong pair is told nothing, and it stays in the list', async ({
  page,
}) => {
  const { number, contactEmail, token } = await given();
  await page.goto('/en/about', { waitUntil: 'networkidle' });
  await page.getByRole('contentinfo').getByRole('link', { name: 'My orders' }).click();
  await expect(page).toHaveURL('/en/orders');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My orders');
  await expect(main(page)).toContainText('No orders on this device yet.');
  const find = button(page, 'Find my order');
  const refusal = page.locator('form [role=alert]');
  await find.click();
  await expect(refusal).toHaveText('Enter the number of your order and the email you ordered with.');
  await page.getByLabel('Order number').fill(String(number + 1));
  await page.getByLabel('Email').fill(contactEmail.toUpperCase());
  await find.click();
  await expect(refusal).toHaveText('We cannot find an order with this number and email.');
  await expect(page.getByLabel('Email')).toHaveValue(contactEmail.toUpperCase());
  await page
    .getByLabel('Order number')
    .fill(String(number).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)] ?? ''));
  await page.getByLabel('Email').press('Enter');
  await expect(page).toHaveURL(`/en/orders/${token}`);
  await page.goto('/en/orders');
  await expect(main(page)).toContainText(`Order ${number} · We have your order`);
  await expect(page.getByLabel('Order number')).toBeHidden(); // for another one it opens
  await main(page).getByText('Ordered on another device?').click();
  await expect(page.getByLabel('Order number')).toBeVisible();
});

test('signed in, and ordered with another email: found with its number here too, and it joins the others', async ({
  page,
}) => {
  await signedIn(page);
  const { number, contactEmail, token } = await given({ status: 'DELIVERED', ...due(-3) });
  await page.goto('/en/account', { waitUntil: 'networkidle' });
  await expect(main(page)).toContainText('Your first order will wait for you here.');
  await main(page).getByText('Ordered on another device?').click();
  await page.getByLabel('Order number').fill(String(number));
  await page.getByLabel('Email', { exact: true }).fill(contactEmail);
  await button(page, 'Find my order').click();
  await expect(page).toHaveURL(`/en/orders/${token}`);
  await page.goto('/en/account');
  await expect(main(page).locator('.past > li')).toHaveCount(1);
});

test('from one order back to all of them, also after its link to whoever can help', async ({ page, baseURL }) => {
  const order = await given();
  await knows(page, baseURL, [order]);
  await page.goto('/en/orders');
  await main(page).getByRole('link', { name: 'See order' }).click();
  await page.getByRole('link', { name: 'Need to change something?' }).click();
  await expect(page).toHaveURL(`/en/orders/${order.token}#help`);
  if (isPhone(page)) await page.getByRole('banner').getByRole('link', { name: 'Back', exact: true }).click();
  else await page.goBack();
  await expect(page).toHaveURL('/en/orders');
});

test('two on their way, and two that are over: the next one stands on top, and one can be had again', async ({
  page,
  baseURL,
}) => {
  const [later, next] = [await given(due(3)), await given(due(1))];
  const product = await db.product.findUniqueOrThrow({ where: { slug: 'the-rose-box' } });
  const box = { productId: product.id, nameEn: 'The Rose Box', nameAr: 'علبة الورد', quantity: 2 };
  const items = { create: [{ ...box, unitPriceFils: 15_500, lineTotalFils: 31_000 }] };
  const over = [
    await given({ status: 'DELIVERED', ...due(-3), items }),
    await given({ status: 'CANCELLED', ...due(-5) }),
  ];
  await knows(page, baseURL, [...over, later, next]);
  await page.goto('/en/orders');
  // When it comes is what one reads first. The one after it is a line
  const current = main(page).locator('.current');
  await expect(current.getByRole('heading')).toHaveText(/^Arrives tomorrow between .+ and .+$/);
  await expect(current).toContainText(`Order ${next.number} · We have your order`);
  const after = main(page).locator('.current + .past > li');
  await expect(after).toHaveCount(1);
  await expect(after).toContainText(/Arrives on \w+,\s\d+\s\w+ between/);
  await expect(after).toContainText(`Order ${later.number} · We have your order`);
  await expect(after.getByRole('link', { name: 'See order' })).toHaveAttribute('href', `/en/orders/${later.token}`);
  await expect(main(page).locator('section .past > li')).toHaveCount(2);
  await expect(main(page).locator('section .past')).toContainText('Cancelled');
  await main(page).locator('section .past > li').filter({ hasText: '2 × The Rose Box' }).getByRole('button').click();
  await expect(page).toHaveURL('/en/cart');
  await expect(main(page).locator('.line')).toContainText('The Rose Box');
});

test('four on their way need little more than one screen of a phone', async ({ page, baseURL }) => {
  const orders = [];
  for (const days of [1, 2, 3, 4]) orders.push(await given(due(days)));
  await knows(page, baseURL, orders);
  await page.setViewportSize({ width: 390, height: 664 });
  for (const address of ['/en/orders', '/ar/orders']) {
    await page.goto(address);
    await expect(main(page).locator('.current, .current + .past > li')).toHaveCount(4);
    const last = await main(page).locator('.current + .past > li').last().boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(664 * 1.2);
  }
});

test('somebody of the team who orders in the shop finds the order there, not in the admin', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ storageState: stateOf('owner') });
  const order = await given(due(1));
  await knows(page, baseURL, [order]);
  await page.goto('/en/about', { waitUntil: 'networkidle' });
  for (const place of isPhone(page) ? ['contentinfo', 'dialog'] : ['contentinfo', 'banner'])
    await test.step(place, async () => {
      if (place === 'dialog') await page.getByRole('button', { name: 'Open navigation' }).click();
      const link = page.getByRole(place as 'dialog').getByRole('link', { name: 'My orders' });
      await expect(link).toHaveAttribute('href', '/en/orders');
    });
  await page.goto('/en/orders');
  await expect(main(page)).toContainText(`Order ${order.number} ·`);
  await page.close();
});

test('forgotten here after one question. In the shop they stay, and their links still open them', async ({
  page,
  baseURL,
}) => {
  const order = await given(due(1));
  await knows(page, baseURL, [order]);
  await page.goto('/en/orders', { waitUntil: 'networkidle' });
  await button(page, 'Forget these orders').click();
  const dialog = page.getByRole('dialog', { name: 'Forget these orders?' });
  await dialog.getByRole('button', { name: 'Keep them' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(main(page)).toContainText(`Order ${order.number} ·`);
  await button(page, 'Forget these orders').click();
  await dialog.getByRole('button', { name: 'Forget these orders' }).click();
  await expect(main(page)).toContainText('No orders on this device yet.');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect((await page.context().cookies()).filter(({ name }) => name === 'orders')).toEqual([]);
  await page.goto(`/en/orders/${order.token}`);
  await expect(main(page)).toContainText(String(order.number));
  await page.goto('/en/orders'); // somebody else may have sent the link: opening it is not enough
  await expect(main(page)).toContainText('No orders on this device yet.');
});

test('an unknown link, an unknown page and the old address lead there', async ({ page }) => {
  await page.goto('/en/orders/nobody');
  await expect(main(page).getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/en/orders');
  await page.goto('/ar/nothing');
  await expect(main(page).getByRole('link', { name: 'طلباتي' })).toHaveAttribute('href', '/ar/orders');
  await page.goto('/ar/track');
  await expect(page).toHaveURL('/ar/orders');
});

test('the boxes always stay, and one quiet row above them says what comes next', async ({
  page,
  baseURL,
  browserName,
}) => {
  const order = await given(due(1));
  await knows(page, baseURL, [order]);
  await page.goto('/en');
  await expect(page.locator('.shelf .btn')).toBeVisible();
  if (!isPhone(page)) {
    await expect(row(page)).toBeHidden(); // it stands in the header
    await page.locator('.header').getByRole('link', { name: 'My orders' }).click();
    return expect(page).toHaveURL('/en/orders');
  }
  await expect(row(page)).toHaveText('My ordersArrives tomorrow');
  await expect(page.locator('.stage')).not.toContainText(/Lina|Sara|Order \d/); // neither name nor number
  // WebKit for Windows shows no AVIF, so nothing turns there
  if (browserName !== 'webkit') {
    const piece = page.locator('[data-turn]:not([hidden])');
    await expect(piece).toHaveAttribute('data-turn', 'the-evening-box');
    await page.evaluate(() => {
      for (const one of document.getAnimations()) one.updatePlaybackRate(10);
    });
    await expect(piece).toHaveAttribute('data-turn', 'the-rose-box');
  }
  await row(page).getByRole('link', { name: 'My orders' }).click();
  await expect(page).toHaveURL('/en/orders');
  await expect(main(page).getByRole('heading', { level: 2 }).first()).toHaveText(/^Arrives tomorrow between/);
  await expect(main(page)).toContainText(`Order ${order.number} · We have your order`);
});

test('the quiet row: a pickup has words of its own', async ({ page, baseURL }) => {
  test.skip(!isPhone(page), 'on wide screens it stands in the header');
  const { id: branchId } = await db.branch.findFirstOrThrow({ where: { isActive: true } });
  const place = { branchId, emirate: null, area: null, addressLine: null };
  const pickup = { ...place, deliveryFeeFils: 0, totalFils: 15_500 };
  for (const [data, says] of [
    [due(1), 'My ordersPickup tomorrow'],
    [{ status: 'OUT_FOR_DELIVERY', ...due(0) }, 'My ordersReady for you'],
  ] as [Data, string][]) {
    await knows(page, baseURL, [await given({ ...pickup, ...data })]);
    await page.goto('/en');
    await expect(row(page)).toHaveText(says);
  }
});

const inDays = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short' });
const inThree = inDays.format(new Date(Date.now() + 3 * DAY)).replace(' ', '\\s');
const SAYS: [string, Data, string | RegExp][] = [
  ['in three days', due(3), new RegExp(`^My ordersArrives on \\w+,\\s${inThree}$`)], // short, so that it stays one line
  ['on its way', { status: 'OUT_FOR_DELIVERY', ...due(0) }, 'My ordersOn the way'],
  ['late', due(-1), 'My ordersBeing prepared'], // never a time that has passed
  [
    'not paid yet',
    { status: 'AWAITING_PAYMENT', paymentMethod: 'CARD', paymentExpiresAt: new Date(Date.now() + DAY), ...due(1) },
    'My ordersOne step left: payment',
  ],
  ['cancelled', { status: 'CANCELLED', ...due(1) }, ''],
];
for (const [name, data, says] of SAYS) {
  test(`the quiet row: ${name}`, async ({ page, baseURL }) => {
    test.skip(!isPhone(page), 'on wide screens it stands in the header');
    await knows(page, baseURL, [await given(data)]);
    await page.goto('/en');
    await expect(page.locator('.shelf .btn')).toBeVisible();
    if (says) await expect(row(page)).toHaveText(says);
    else await expect(row(page)).toHaveCount(0);
  });
}
