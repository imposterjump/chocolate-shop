import { expect, type Page, type Route, test } from '@playwright/test';
import type { Prisma } from '../../src/generated/prisma/client';
import { chocolate, db } from './database';
import { choose, kept } from './kept-cart';
import { rememberShop, set } from './whole-shop';

// "Place order", and everything that can come in between. These tests change the shop, so they run alone

const AREA = 'Al Safa';
const mail = '@ordering.example.com';
let email: string; // everybody orders for the first time
let item: Awaited<ReturnType<typeof chocolate>>;
let undo: () => Promise<unknown>;

test.beforeAll(async () => {
  undo = await rememberShop();
});
test.beforeEach(async ({ page }, { testId }) => {
  email = `${testId}${mail}`;
  item = await chocolate({ isVisible: true }); // 155, 14 boxes
  await open(page);
});
test.afterEach(async () => {
  await undo();
  await db.order.deleteMany({ where: { contactEmail: { endsWith: mail } } });
  await db.customer.deleteMany({ where: { email: { endsWith: mail } } });
  await db.discountCode.deleteMany({ where: { code: { startsWith: 'TEST' } } });
  await db.product.delete({ where: { id: item.id } });
});
test.afterAll(() => db.$disconnect());

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const option = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
const button = (page: Page) => page.getByRole('button', { name: /^Place order/ });
const refusal = (page: Page) => page.locator('form [role=alert]');
const total = (page: Page) => page.locator('.total');
const wrong = (page: Page) => page.locator('[data-wrong]:visible');
const orders = () => db.order.findMany({ where: { contactEmail: email }, include: { items: true, customer: true } });
const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: item.id } })).stock;

/** The checkout with one box and with everything typed. */
async function open(page: Page, more: Parameters<typeof kept>[1][number] | object = {}) {
  await kept(page, [{ slug: item.slug, ...more }]);
  await page.goto('/en/checkout');
  await field(page, 'Area').fill(AREA);
  await field(page, 'Street, building and flat').fill('Street 12, Villa 3');
  await field(page, 'Name').fill('Sara Ahmed');
  await field(page, 'Mobile').fill(`050 ${email.replace(/\D/g, '').padEnd(7, '7').slice(0, 7)}`);
  await field(page, 'Email').fill(email.toUpperCase());
}
/** While the total is on its way the button ignores every press. */
async function press(page: Page) {
  await expect(button(page)).not.toHaveAttribute('aria-busy');
  await button(page).click();
}
/** The page of the order has opened, and has emptied the cart. */
const isEmptied = (page: Page) =>
  expect.poll(() => page.evaluate(() => localStorage.getItem('cart'))).toContain('"lines":[]');
/** The whole way: one order, and the browser is at the place where it goes on. */
async function placed(page: Page, at = 'orders') {
  await press(page);
  await expect(page).toHaveURL(new RegExp(`/en/${at}/[\\w-]{20,}$`));
  const all = await orders();
  expect(all).toHaveLength(1);
  const [order] = all;
  if (!order) throw new Error('no order');
  expect(page.url()).toContain(order.token);
  if (at === 'orders') await isEmptied(page);
  return order;
}

test('pressed twice: one order, exactly as it stood on the page', async ({ page, context }) => {
  await expect(total(page)).toContainText('AED 185');
  await button(page).dblclick();
  await expect(page).toHaveURL(/\/en\/orders\/[\w-]{20,}$/);
  const all = await orders();
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({
    status: 'NEW',
    paymentMethod: 'CASH',
    totalFils: 18500,
    contactName: 'Sara Ahmed',
    emirate: 'DUBAI',
    area: AREA,
    locale: 'en',
    customer: { email },
    items: [{ quantity: 1 }],
  });
  expect(await stock()).toBe(13);
  const remembered = (await context.cookies()).find(({ name }) => name === 'orders');
  expect(remembered).toMatchObject({ value: all[0]?.token, httpOnly: true });
  expect(((remembered?.expires ?? 0) - Date.now() / 1000) / 86_400).toBeCloseTo(90, 1); // not only until the browser closes

  await isEmptied(page);
  await page.goto('/en/cart');
  await expect(page.getByRole('main')).toContainText('Your cart is empty');

  // If its page never opened, the cart is still there. But it is an order by now, so the checkout leads to it
  await kept(page, [{ slug: item.slug }]);
  await page.evaluate((ordered) => {
    localStorage.setItem('cart', JSON.stringify({ ...JSON.parse(localStorage.getItem('cart') ?? ''), ordered }));
  }, all[0]?.token);
  await page.goto('/en/checkout');
  await expect(page).toHaveURL(`/en/orders/${all[0]?.token}`);
  expect(await orders()).toHaveLength(1);
});

test('the answer is lost on its way: whoever presses again gets the order that is there', async ({ page }) => {
  let sent = 0;
  const lose = async (route: Route) => {
    if (!route.request().postData()?.includes('totalSeenFils')) return route.continue();
    sent++;
    await route.fetch();
    await route.abort();
  };
  await page.route('**/en/checkout', lose);
  await press(page);
  await expect(refusal(page)).toContainText('Press “Place order” again, nothing is ordered twice.');
  expect(await orders()).toHaveLength(1);
  await page.reload(); // the key is still known
  await expect(field(page, 'Area')).toHaveValue(AREA);
  await press(page);
  await expect(refusal(page)).toBeVisible();
  expect(sent).toBe(2);
  await page.unroute('**/en/checkout', lose);
  await placed(page);
  expect(await stock()).toBe(13);
});

test('the network is silent: after 15 seconds the page speaks, and nothing is ordered twice', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await expect(total(page)).toContainText('AED 185');
  const swallow = async (route: Route) => {
    if (!route.request().postData()?.includes('totalSeenFils')) return route.continue();
    await route.fetch(); // it arrives, and nobody hears of it
  };
  await page.route('**/en/checkout', swallow);
  await press(page);
  await expect.poll(async () => (await orders()).length).toBe(1);
  await expect(refusal(page)).toHaveCount(0);
  await page.clock.fastForward(16_000);
  await expect(refusal(page)).toContainText('Press “Place order” again, nothing is ordered twice.');
  await page.unroute('**/en/checkout', swallow);
  await page.reload();
  await placed(page);
});
test('the answer is lost, then something else is ordered: they hear of the first one and decide', async ({ page }) => {
  const lose = async (route: Route) => {
    if (!route.request().postData()?.includes('totalSeenFils')) return route.continue();
    await route.fetch();
    await route.abort();
  };
  await page.route('**/en/checkout', lose);
  await press(page);
  await expect(refusal(page)).toContainText('Press “Place order” again, nothing is ordered twice.');
  await page.unroute('**/en/checkout', lose);
  await choose(option(page, 'Sharjah'));
  await press(page);
  await expect(refusal(page)).toContainText('An order you sent before did reach us.');
  const [first, ...others] = await orders();
  expect(first).toMatchObject({ emirate: 'DUBAI' });
  expect(others).toHaveLength(0);
  const link = refusal(page).getByRole('link', { name: 'Look at it' });
  await expect(link).toHaveAttribute('href', `/en/orders/${first?.token}`);
  await expect(field(page, 'Area')).toHaveValue(AREA);

  await press(page); // they want this one too
  await expect(page).toHaveURL(/\/en\/orders\/[\w-]{20,}$/);
  expect((await orders()).map(({ emirate }) => emirate).toSorted()).toEqual(['DUBAI', 'SHARJAH']);
  expect(await stock()).toBe(12);
});

test('the answer is lost and they bought the last box: nobody tells them that it is sold out', async ({ page }) => {
  await db.product.update({ where: { id: item.id }, data: { stock: 1 } });
  const lose = async (route: Route) => {
    if (!route.request().postData()?.includes('totalSeenFils')) return route.continue();
    await route.fetch();
    await route.abort();
  };
  await page.route('**/en/checkout', lose);
  await press(page);
  await expect(refusal(page)).toBeVisible();
  await page.unroute('**/en/checkout', lose);
  await page.reload();
  await expect(refusal(page)).toContainText('Press “Place order” again, nothing is ordered twice.');
  await expect(wrong(page)).toContainText('Sold out');
  await press(page);
  await expect(refusal(page)).toContainText('An order you sent before did reach us.');
  await expect(refusal(page).getByRole('link', { name: 'Look at it' })).toBeVisible();
  expect(await orders()).toHaveLength(1);

  await press(page); // now they know, and the line leads as always
  await expect(wrong(page)).toBeFocused();
  expect(await orders()).toHaveLength(1);
});

test('a new price: both totals, and the button says what it costs now', async ({ page }) => {
  await expect(total(page)).toContainText('AED 185');
  await db.product.update({ where: { id: item.id }, data: { priceFils: 16_050 } });
  await press(page);
  await expect(refusal(page)).toContainText(/changed from.*185.*to.*190\.50/);
  await expect(button(page)).toContainText('190.50');
  await expect(total(page)).toContainText('AED 190.50');
  expect(await orders()).toHaveLength(0);
  expect(await placed(page)).toMatchObject({ totalFils: 19_050 });
});

test('boxes that others were faster to buy: settled in the last look', async ({ page }) => {
  await open(page, { quantity: 3 });
  await expect(total(page)).toContainText('AED 495');
  await db.product.update({ where: { id: item.id }, data: { stock: 2 } });
  await press(page);
  await expect(wrong(page)).toContainText('Only 2 boxes left');
  await expect(wrong(page)).toBeFocused();
  await expect(refusal(page)).toHaveCount(0);
  await press(page); // still open: it leads there and sends nothing
  await expect(wrong(page)).toBeFocused();
  await page.getByRole('button', { name: 'Take 2' }).click();
  await expect(wrong(page)).toHaveCount(0);
  await expect(page.locator('.look li')).toBeFocused();
  await expect(refusal(page)).toHaveCount(0);
  await expect(total(page)).toContainText('AED 340');
  await expect(field(page, 'Area')).toHaveValue(AREA);
  expect(await placed(page)).toMatchObject({ totalFils: 34_000 });
  expect(await stock()).toBe(0);
});

test('what is gone altogether: the extra, one of two chocolates, then the last one', async ({ page }) => {
  const other = await chocolate({ isVisible: true });
  const extra = await db.extra.create({ data: { nameEn: 'Test bow', nameAr: 'ربطة', priceFils: 1000 } });
  const without = page.locator('.look').getByRole('button', { name: 'Continue without it' });
  try {
    await kept(page, [{ slug: item.slug, extras: [{ extraId: extra.id }] }, { slug: other.slug }]);
    await page.goto('/en/checkout');
    await expect(total(page)).toContainText('AED 350');
    await db.extra.update({ where: { id: extra.id }, data: { isAvailable: false } });
    await press(page);
    await expect(wrong(page)).toBeFocused();
    await without.click();
    await expect(wrong(page)).toHaveCount(0);
    await expect(total(page)).toContainText('AED 340');

    await db.product.update({ where: { id: other.id }, data: { archivedAt: new Date(), isVisible: false } });
    await press(page);
    await expect(wrong(page)).toBeFocused();
    await without.click();
    await expect(page.locator('.look li')).toHaveCount(1);
    await expect(total(page)).toContainText('AED 185');

    await db.product.update({ where: { id: item.id }, data: { stock: 0 } });
    await press(page);
    await expect(without).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('Subtotal'); // nothing of it is free
    await expect(option(page, /^Delivery/).locator('..')).toContainText('AED 30');
    await without.click();
    await expect(page).toHaveURL('/en/cart');
    await expect(page.getByRole('main')).toContainText('Your cart is empty');
    expect(await orders()).toHaveLength(0);
  } finally {
    await db.extra.deleteMany({ where: { id: extra.id } });
    await db.product.delete({ where: { id: other.id } });
  }
});

test('the kitchen needs 48 hours instead of 24 by now: a new earliest time, nothing typed is lost', async ({
  page,
}) => {
  await expect(option(page, /^The earliest time/)).toBeChecked();
  await set({ deliveryHoursAhead: 48 });
  await press(page);
  await expect(wrong(page)).toHaveText('We need at least 48 hours. Please choose a later time.');
  await expect(wrong(page)).toBeFocused();
  await expect(page.locator('.asks')).toContainText('Delivery takes at least 48 hours.');
  await expect(field(page, 'Area')).toHaveValue(AREA);
  await expect(field(page, 'Mobile')).not.toHaveValue('');
  const { dueFrom } = await placed(page);
  expect(dueFrom.getTime()).toBeGreaterThan(Date.now() + 47.9 * 3_600_000);
});

test('the chosen time fills up: told once, then the one that stands there instead counts', async ({ page }) => {
  await choose(option(page, 'Choose a day and time'));
  const day = page.getByRole('group', { name: 'Day' }).getByRole('radio');
  const time = page.getByRole('group', { name: 'Time' }).getByRole('radio');
  await choose(day.nth(3));
  await choose(time.nth(2));
  const windows = await db.timeWindow.findMany({ orderBy: { startMinute: 'asc' } });
  await db.timeWindow.update({ where: { id: windows[2]?.id }, data: { maxOrders: 0 } });
  await press(page);
  await expect(wrong(page)).toHaveText('This time just filled up. Please choose another one.');
  await expect(wrong(page)).toBeFocused();
  await expect(time.nth(2)).toBeDisabled();
  await choose(day.nth(3));
  await expect(wrong(page)).toHaveCount(0);

  // The same while the page is loaded again: the first press only leads there
  await choose(time.nth(1));
  await db.timeWindow.update({ where: { id: windows[1]?.id }, data: { maxOrders: 0 } });
  await page.reload();
  await expect(wrong(page)).toHaveText('This time is no longer available. Please choose another one.');
  await press(page);
  await expect(wrong(page)).toBeFocused();
  expect(await orders()).toHaveLength(0);
  await placed(page);
});

test('the branch closes: others are left, then none', async ({ page }) => {
  const branches = await db.branch.findMany({ orderBy: { position: 'asc' } });
  await choose(option(page, /^Pickup/));
  await choose(option(page, new RegExp(`^${branches[0]?.nameEn}`)));
  await db.branch.update({ where: { id: branches[0]?.id }, data: { isActive: false } });
  await press(page);
  await expect(wrong(page)).toContainText('Pickup at this branch is not possible at the moment.');
  await expect(wrong(page)).toBeFocused();
  await expect(page.locator('.asks').getByRole('link', { name: 'Open the map' })).toHaveCount(2);

  await choose(option(page, new RegExp(`^${branches[1]?.nameEn}`)));
  await expect(wrong(page)).toHaveCount(0);
  await db.branch.updateMany({ data: { isActive: false } });
  await press(page);
  await expect(wrong(page)).toContainText('Pickup at this branch is not possible at the moment.');
  await expect(option(page, /^Pickup/)).toHaveCount(0);
  await expect(field(page, 'Area')).toHaveValue(AREA);
  await expect(total(page)).toContainText('AED 185');
  expect(await placed(page)).toMatchObject({ branchId: null, area: AREA, totalFils: 18_500 });
});

test('no delivery to this emirate any more, and orders paused', async ({ page }) => {
  await choose(option(page, 'Sharjah'));
  await set({ emirates: ['DUBAI', 'AJMAN'] });
  await press(page);
  await expect(wrong(page)).toHaveText('We do not deliver to Sharjah at the moment.');
  await expect(wrong(page)).toBeFocused();
  await choose(option(page, 'Ajman'));
  await set({ acceptingOrders: false });
  await press(page);
  await expect(page.getByRole('main')).toContainText('We are not taking new orders right now.');
  await set({ acceptingOrders: true });
  await page.reload();
  await expect(option(page, 'Ajman')).toBeChecked();
  expect(await placed(page)).toMatchObject({ emirate: 'AJMAN' });
});

test('a discount code: wrong, right, taken away, and used already', async ({ page }) => {
  const code = await db.discountCode.create({
    data: { code: 'TEST10', type: 'PERCENT', value: 10, perCustomerLimit: 1 },
  });
  const typed = field(page, 'Discount code');
  await page.getByRole('button', { name: 'I have a discount code' }).click();
  await expect(typed).toBeFocused();
  await typed.fill('nothing');
  await typed.press('Enter');
  await expect(page.locator('.sums')).toContainText('We don’t know this code. Check the spelling.');
  await expect(typed).toBeFocused();
  await expect(total(page)).toContainText('AED 185');

  await typed.fill(' test 10 ');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('.sums')).toContainText('−15.50');
  await expect(total(page)).toContainText('AED 169.50'); // the delivery stays at its price
  await expect(typed).toHaveCount(0);
  const remove = page.getByRole('button', { name: 'Remove' });
  await expect(page.locator('.sums [tabindex="-1"]')).toBeFocused(); // not "Remove": a second Enter would take it away
  await page.keyboard.press('Enter');
  await expect(total(page)).toContainText('AED 169.50');
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await expect(total(page)).toContainText('AED 169.50');
  await expect(total(page)).toContainText('Total with delivery and discount');
  await page.getByRole('link', { name: 'Checkout' }).click();
  await expect(total(page)).toContainText('AED 169.50');
  await remove.click();
  await expect(total(page)).toContainText('AED 185');
  await expect(page.getByRole('button', { name: 'I have a discount code' })).toBeFocused();

  // Only when it is known who orders can it be known that they have used it
  await page.getByRole('button', { name: 'I have a discount code' }).click();
  await typed.fill('TEST10');
  await typed.press('Enter');
  await expect(total(page)).toContainText('AED 169.50');
  expect(await placed(page)).toMatchObject({ discountCodeId: code.id, discountFils: 1550, totalFils: 16_950 });
  await open(page);
  await page.getByRole('button', { name: 'I have a discount code' }).click();
  await typed.fill('TEST10');
  await typed.press('Enter');
  await expect(total(page)).toContainText('AED 169.50');
  await press(page);
  await expect(page.locator('.sums')).toContainText('You have used this code already.');
  await expect(typed).toBeFocused();
  await expect(total(page)).toContainText('AED 185');
  expect(await orders()).toHaveLength(1);
});

test('nothing to pay: no question about it', async ({ page }) => {
  await db.discountCode.create({ data: { code: 'TESTALL', type: 'PERCENT', value: 100 } });
  await choose(option(page, 'Card'));
  await choose(option(page, /^Pickup/));
  await choose(option(page, /^Al Majaz/));
  await page.getByRole('button', { name: 'I have a discount code' }).click();
  await field(page, 'Discount code').fill('TESTALL');
  await field(page, 'Discount code').press('Enter');
  await expect(total(page)).toContainText('Free');
  await expect(page.getByRole('heading', { name: 'Payment' })).toHaveCount(0);
  expect(await placed(page)).toMatchObject({ totalFils: 0, paymentMethod: 'CASH', status: 'NEW' });
});

test('by card: to the payment page, and Back gives the boxes free again', async ({ page }) => {
  await choose(option(page, 'Card'));
  const order = await placed(page, 'checkout/pay');
  expect(order).toMatchObject({ status: 'AWAITING_PAYMENT', paymentMethod: 'CARD' });
  expect(await stock()).toBe(13);
  // The cart knows its order, and what that one has taken: what is added from now on belongs to the next
  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('cart') ?? '{}'));
  expect(cart).toMatchObject({ ordered: order.token, taken: [{ quantity: 1 }], lines: [{ quantity: 1 }] });
  expect(cart.taken[0].productId).toBe(cart.lines[0].productId);
  await page.goBack();
  await expect(field(page, 'Area')).toHaveValue(AREA);
  await expect(option(page, 'Card')).toBeChecked();
  await expect.poll(stock).toBe(14);
  expect(await orders()).toMatchObject([{ status: 'CANCELLED' }]);

  // Another tab orders from the same cart meanwhile: this one does not order a second time
  const other = await page.context().newPage();
  await other.goto('/en/cart');
  await other.evaluate((ordered) => {
    const cart = JSON.parse(localStorage.getItem('cart') ?? '{}');
    localStorage.setItem('cart', JSON.stringify({ ...cart, ordered }));
  }, order.token);
  await db.order.update({ where: { id: order.id }, data: { status: 'NEW' } });
  await press(page);
  await expect(page).toHaveURL(`/en/orders/${order.token}`);
  expect(await orders()).toHaveLength(1);
});

test('back from the site of a gateway: a page out of the memory of the phone asks again', async ({ page }) => {
  await choose(option(page, 'Card'));
  const order = await placed(page, 'checkout/pay');
  let isSilent = true;
  await page.route('**/en/checkout', (route) =>
    isSilent && route.request().method() === 'POST' ? route.abort() : route.continue(),
  );
  await page.goBack();
  await expect(page.getByRole('main')).toContainText('We cannot reach the shop right now. We keep trying.');
  expect(await orders()).toMatchObject([{ status: 'AWAITING_PAYMENT' }]);
  isSilent = false;
  await expect(field(page, 'Area')).toHaveValue(AREA, { timeout: 10_000 });
  await expect.poll(stock).toBe(14);

  // As an iPhone brings it back: the page as it was left, with an order that belongs to its cart
  await page.evaluate((ordered) => {
    const cart = JSON.parse(localStorage.getItem('cart') ?? '{}');
    localStorage.setItem('cart', JSON.stringify({ ...cart, ordered }));
  }, order.token);
  await db.order.update({ where: { id: order.id }, data: { status: 'NEW' } });
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(page).toHaveURL(`/en/orders/${order.token}`);
});

test('a fourth cash order that is still open has to be paid by card', async ({ page }) => {
  const first = await placed(page);
  const { id: _, number: __, items: ___, customer: ____, search: _____, ...same } = first;
  for (const n of [1, 2]) {
    const key = `${same.idempotencyKey}-${n}`;
    await db.order.create({
      data: { ...same, token: `${same.token}-${n}`, idempotencyKey: key } as Prisma.OrderUncheckedCreateInput,
    });
  }
  await open(page);
  await press(page);
  await expect(wrong(page)).toContainText('You already have three open cash orders.');
  await expect(wrong(page)).toBeFocused();
  await expect(wrong(page).getByRole('link', { name: 'call us' })).toHaveAttribute('href', 'tel:+97140000000');
  await choose(option(page, 'Card'));
  await expect(wrong(page)).toHaveCount(0);
  await press(page);
  await expect(page).toHaveURL(/\/en\/checkout\/pay\//);
});

test('with a tax number the receipt is a tax invoice', async ({ page }) => {
  await set({ trn: '100000000000003', vatRateBps: 500 });
  await page.reload();
  const { token } = await placed(page);
  await expect(page.getByRole('main')).toContainText('VAT 5% included');
  await page.goto(`/en/orders/${token}?print=1`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tax Invoice');
  const receipt = page.locator('.receipt');
  await expect(receipt).toContainText('Tax number: 100000000000003');
  await expect(receipt).toContainText('VAT 5% included');
  await expect(receipt).toContainText('8.81'); // of 185

  // The shop has given its number back since: no word about tax any more, also not for an order that had some
  await set({ trn: null });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Receipt');
  await expect(receipt).not.toContainText(/tax|vat/i);
  await page.goto(`/en/orders/${token}`);
  await expect(page.getByRole('main')).not.toContainText(/tax|vat/i);
});
