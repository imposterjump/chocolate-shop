import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import type { Order } from '../../src/generated/prisma/client';
import { CASH, db, forgetOrders, waitingOrder } from './database';
import { kept } from './kept-cart';

// The page of an order. Every test has an order of its own, and none of its chocolates belongs to the shop any more

test.afterAll(async () => {
  await forgetOrders();
  await db.$disconnect();
});

const HOUR = 3_600_000;
const hours = (n: number) => new Date(Date.now() + n * HOUR);
const slab = (page: Page) => page.locator('.slab');
const news = (page: Page) => slab(page).getByRole('status');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const read = ({ id }: Order) => db.order.findUniqueOrThrow({ where: { id } });

const ROSE = {
  nameEn: 'The Rose Box',
  nameAr: 'علبة الورد',
  quantity: 1,
  unitPriceFils: 15_500,
  lineTotalFils: 15_500,
};
type Data = NonNullable<Parameters<typeof waitingOrder>[0]>;
const event = (by: 'CUSTOMER' | 'TEAM' | 'SYSTEM', toStatus: Order['status']) => ({
  create: { type: 'STATUS' as const, by, toStatus },
});

/** An order in cash that was placed just now, if nothing else is said. */
async function given(data: Data = {}) {
  return waitingOrder({
    ...CASH,
    items: { create: [ROSE] },
    events: event('CUSTOMER', 'NEW'),
    ...data,
  });
}
async function open(page: Page, data: Data = {}) {
  const order = await given(data);
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' }); // it listens now
  return order;
}

test('thank you, and everything that was ordered', async ({ page }) => {
  const ribbon = { nameEn: 'Gift ribbon', nameAr: 'شريط هدية', unitPriceFils: 1000 };
  const card = { nameEn: 'Greeting card', nameAr: 'بطاقة تهنئة', unitPriceFils: 800, text: 'مبروك <b>سارة</b>' };
  const box = { ...ROSE, inscription: 'Sara', extras: { create: [ribbon, card] } };
  const order = await open(page, { items: { create: [box] }, driverNote: 'Ring twice' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thank you, Sara');
  await expect(news(page)).toContainText(/We have your order\. It arrives .+ between .+ and .+\./);
  await expect(page.locator('.steps [aria-current=step]')).toHaveText('Received');
  await expect(page).toHaveTitle(new RegExp(`^Order ${order.number}`));
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[name=referrer]')).toHaveAttribute('content', 'no-referrer');
  const main = page.getByRole('main');
  for (const words of [
    '1 × The Rose Box',
    'Gift ribbon',
    'Greeting card',
    'Sara',
    card.text,
    'Al Safa',
    'Ring twice',
  ]) {
    await expect(main).toContainText(words);
  }
  for (const words of ['Street 12, Villa 3', 'Dubai', order.contactEmail, 'Cash on delivery', '185']) {
    await expect(main).toContainText(words);
  }

  // The same order in the other language: the page and its chocolates in that one
  await page.goto(`/ar/orders/${order.token}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('شكرًا لك يا Sara');
  await expect(main).toContainText('علبة الورد');
  await expect(main).toContainText('شريط هدية');
});

const STATES: [string, Data, RegExp, string | null][] = [
  ['late', { status: 'PREPARING', dueUntil: hours(-1) }, /longer than planned/, 'Being prepared'],
  [
    'a new time',
    { status: 'PREPARING', timeChangedAt: hours(-1) },
    /The time has changed\. .+ now arrives/,
    'Being prepared',
  ],
  ['on the way', { status: 'OUT_FOR_DELIVERY' }, /on the way.*It arrives/, 'On the way'],
  [
    'delivered',
    { status: 'DELIVERED', deliveredAt: hours(0), dueUntil: hours(-1) },
    /Enjoy them.*Delivered on/,
    'Delivered',
  ],
  [
    'given back',
    {
      status: 'CANCELLED',
      paymentStatus: 'REFUNDED',
      payments: { create: { provider: 'demo', providerRef: randomUUID(), amountFils: 18_500, status: 'REFUNDED' } },
    },
    /was cancelled.*We gave your money back/,
    null,
  ],
  [
    'paid too late',
    {
      status: 'CANCELLED',
      events: event('SYSTEM', 'CANCELLED'),
      payments: { create: { provider: 'demo', providerRef: randomUUID(), amountFils: 18_500, status: 'PAID' } },
    },
    /the last box was already gone\. We will give your money back/,
    null,
  ],
];
for (const [name, data, words, step] of STATES) {
  test(`how it stands: ${name}`, async ({ page }) => {
    const { payments, ...rest } = data;
    const ref = payments?.create && { create: { ...payments.create, providerRef: randomUUID() } };
    await open(page, { ...rest, ...(ref && { payments: ref as Data['payments'] }) });
    await expect(news(page)).toContainText(words);
    const current = page.locator('.steps [aria-current=step]');
    if (step) await expect(current).toHaveText(step);
    else await expect(page.locator('.steps')).toHaveCount(0);
    await expect(page.getByRole('main')).toContainText('Do you have a question?');
    await expect(button(page, 'Cancel order')).toHaveCount(0);
    // Somebody to call: always below, at once when it is late, otherwise a link under the status leads there
    const call = 'a[href="tel:+97140000000"]';
    await expect(page.locator('#help').locator(call)).toBeVisible();
    await expect(slab(page).locator(call)).toHaveCount(name === 'late' ? 1 : 0);
    const isOnItsWay = ['a new time', 'on the way'].includes(name);
    await expect(slab(page).getByRole('link', { name: 'Do you have a question?' })).toHaveCount(isOnItsWay ? 1 : 0);
    // What was cancelled has no receipt that somebody could hand in
    await expect(page.getByRole('link', { name: 'Print receipt' })).toHaveCount(step ? 1 : 0);
  });
}

test('a pickup: its branch, its own words, and ready is never late', async ({ page }) => {
  const branch = await db.branch.findFirstOrThrow({ orderBy: { position: 'asc' } });
  const free = { deliveryFeeFils: 0, totalFils: 15_500, emirate: null, area: null, addressLine: null };
  await open(page, { ...free, branchId: branch.id, status: 'OUT_FOR_DELIVERY', dueUntil: hours(-1) });
  await expect(news(page)).toContainText('Your chocolates are ready for you');
  await expect(news(page)).not.toContainText('longer');
  await expect(page.locator('.steps')).toHaveText('ReceivedBeing preparedReady for youPicked up');
  const main = page.getByRole('main');
  await expect(main).toContainText('Pick it up at');
  await expect(main).toContainText(branch.nameEn);
  await expect(main).toContainText('Cash at the branch');
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveAttribute('href', /^https:/);
});

test('it goes on by itself', async ({ page }) => {
  await page.clock.install();
  const { id } = await open(page);
  await expect(button(page, 'Cancel order')).toBeVisible();
  await db.order.update({ where: { id }, data: { status: 'PREPARING' } });
  await expect(async () => {
    await page.clock.fastForward(30_000); // the first time may come before the page has started
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('We are preparing your order', { timeout: 2_000 });
  }).toPass();
  await expect(button(page, 'Cancel order')).toHaveCount(0);
});

test('the cart is emptied by its own order, and only once it is placed for good', async ({ page }) => {
  const [today, yesterday] = [await given({ status: 'AWAITING_PAYMENT', paymentExpiresAt: hours(0.5) }), await given()];
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.evaluate((ordered) => {
    localStorage.setItem('cart', JSON.stringify({ ...JSON.parse(localStorage.getItem('cart') ?? ''), ordered }));
    sessionStorage.setItem('checkout', '{"area":"Al Safa"}');
  }, today.token);
  const cart = () => page.evaluate(() => JSON.parse(localStorage.getItem('cart') ?? '').lines.length);
  const open = ({ token }: Order) => page.goto(`/en/orders/${token}`, { waitUntil: 'networkidle' });
  await open(yesterday);
  expect(await cart()).toBe(1);
  await open(today);
  expect(await cart()).toBe(1); // it waits for its payment: "Change order" needs the cart
  await db.order.update({ where: { id: today.id }, data: { status: 'NEW', paymentStatus: 'PAID' } });
  await open(today);
  await expect.poll(cart).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem('checkout'))).toBeNull();

  // Its page is opened a day late, and a second box was added since: that one stays
  await kept(page, [{ slug: 'the-rose-box' }, { slug: 'the-evening-box' }]);
  await page.evaluate((ordered) => {
    const cart = JSON.parse(localStorage.getItem('cart') ?? '');
    localStorage.setItem('cart', JSON.stringify({ ...cart, ordered, taken: cart.lines.slice(0, 1) }));
  }, today.token);
  await open(today);
  await expect.poll(cart).toBe(1);
});

test('finish paying, or read that the time is over', async ({ page }) => {
  const waits = {
    status: 'AWAITING_PAYMENT',
    paymentMethod: 'CARD',
    events: event('CUSTOMER', 'AWAITING_PAYMENT'),
  } as const;
  const { token } = await open(page, { ...waits, paymentExpiresAt: hours(0.5) });
  await expect(news(page)).toContainText('Your chocolates are held until');
  await expect(slab(page).getByRole('link', { name: 'Need to change something?' })).toBeVisible();
  await button(page, 'Finish paying').dblclick();
  await expect(page).toHaveURL(`/en/checkout/pay/${token}`);

  // Cancelled in another tab: the button goes, and the keys go on at the title
  const gone = await open(page, { ...waits, paymentExpiresAt: hours(0.5) });
  await db.order.update({ where: { id: gone.id }, data: { status: 'CANCELLED' } });
  await button(page, 'Finish paying').click();
  await expect(news(page)).toContainText('This order was cancelled');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  const late = await open(page, { ...waits, paymentExpiresAt: hours(-0.1) });
  await expect(news(page)).toContainText('The 30 minutes are over');
  await expect(slab(page).getByRole('link', { name: 'Back to cart' })).toHaveAttribute('href', '/en/cart');
  await expect(button(page, 'Finish paying')).toHaveCount(0);
  expect(await read(late)).toMatchObject({ status: 'CANCELLED' });
});

test('delivered: a guest too has it again with one tap, with every word on the card', async ({ page }) => {
  const { id } = await db.product.findUniqueOrThrow({ where: { slug: 'the-rose-box' } });
  const extra = await db.extra.findFirstOrThrow({ where: { promptEn: { not: null }, isAvailable: true } });
  const { nameEn, nameAr, priceFils } = extra;
  const card = { extraId: extra.id, nameEn, nameAr, unitPriceFils: priceFils, text: 'Happy birthday, Lina!' };
  const items = { create: [{ ...ROSE, productId: id, extras: { create: [card] } }] };
  await open(page, { status: 'DELIVERED', deliveredAt: hours(0), items });
  await expect(page.getByRole('main')).toContainText('Delivered to');
  await slab(page).getByRole('button', { name: 'Order it again' }).click();
  await expect(page).toHaveURL('/en/cart');
  await expect(page.locator('.line')).toContainText(`${nameEn} “Happy birthday, Lina!”`); // nobody sends it on unseen
});

test('cancelled in cash: there is nothing to pay, and the way leads on', async ({ page }) => {
  await open(page, { status: 'CANCELLED', events: event('CUSTOMER', 'CANCELLED') });
  await expect(news(page)).toContainText('There is nothing to pay.');
  await expect(slab(page).getByRole('link', { name: 'See all chocolates' })).toHaveAttribute('href', '/en/shop');
});

test('from the status one link leads to whoever can change something', async ({ page }) => {
  await open(page);
  const help = page.locator('#help');
  await expect(help.getByRole('heading')).not.toBeInViewport();
  await slab(page).getByRole('link', { name: 'Need to change something?' }).click();
  await expect(help.getByRole('heading', { name: 'Need to change something?' })).toBeInViewport({ ratio: 1 });
  await expect(help.locator('a[href="tel:+97140000000"]')).toBeVisible();
  await expect(help.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  await expect(button(page, 'Cancel order')).toBeVisible();
});

test('cancel: asks once, and says what becomes of the money', async ({ page }) => {
  const payments = {
    create: { provider: 'demo', providerRef: randomUUID(), amountFils: 18_500, status: 'PAID' as const },
  };
  const order = await open(page, { paymentMethod: 'CARD', paymentStatus: 'PAID', payments });
  await button(page, 'Cancel order').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('we give your money back');
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await read(order)).toMatchObject({ status: 'NEW' });
  await button(page, 'Cancel order').click();
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect(news(page)).toContainText('This order was cancelled');
  await expect(news(page)).toContainText('We will give your money back.');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.steps')).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText('Delivering to');
  await expect(news(page)).toBeInViewport();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect(await read(order)).toMatchObject({ status: 'CANCELLED' });
});

test('too late to cancel: the page says so, with the number, and how the order stands now', async ({ page }) => {
  const { id } = await open(page);
  await button(page, 'Cancel order').click();
  await db.order.update({ where: { id }, data: { status: 'PREPARING' } });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel order' }).click();
  const refusal = page.getByRole('main').getByRole('alert');
  await expect(refusal).toContainText('already');
  await expect(refusal.getByRole('link')).toHaveAttribute('href', /^tel:\+/);
  await expect(news(page)).toContainText('We are preparing your order');
  await expect(refusal).toBeInViewport();
  await expect(refusal).toBeFocused(); // the button is gone
});

test('the receipt: every line, black on white, and its head on every sheet', async ({ page }, { project }) => {
  const lines = Array.from({ length: 30 }, (_, n) => ({ ...ROSE, nameEn: `Box ${n + 1}` }));
  await page.addInitScript(() => {
    window.print = () => document.body.append(Object.assign(document.createElement('i'), { className: 'printed' }));
  });
  const { token, number } = await open(page, { items: { create: lines } });
  await page.getByRole('contentinfo').getByRole('button', { name: 'Dark mode' }).click();
  await page.waitForFunction(() => document.getAnimations().length === 0); // while the page melts it takes no press
  await page.getByRole('link', { name: 'Print receipt' }).click();
  await expect(page).toHaveURL(`/en/orders/${token}?print=1`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Receipt'); // no tax number, no word about tax
  await expect(page.locator('.receipt')).not.toContainText(/tax|vat/i);
  await expect(page.locator('.receipt .line')).toHaveCount(30);
  await expect(page.locator('.printed')).toHaveCount(1); // by itself
  await button(page, 'Print receipt').click();
  await expect(page.locator('.printed')).toHaveCount(2);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.receipt')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.getByRole('contentinfo')).toBeHidden();
  await expect(page.locator('thead')).toContainText(`Order ${number}`);
  await page.emulateMedia({ media: 'print' });
  await expect(button(page, 'Print receipt')).toBeHidden();
  await expect(page.locator('thead')).toHaveCSS('display', 'table-header-group'); // this is what repeats it
  if (project.name === 'iphone') return; // only Chromium can print into a file
  const sheets = (await page.pdf({ format: 'A4' })).toString('latin1').match(/\/Type\s*\/Page\b/g);
  expect(sheets?.length).toBeGreaterThan(1);
});

test('an unknown link says nothing about any order', async ({ page }) => {
  const answer = await page.goto(`/en/orders/${randomUUID()}`);
  expect(answer?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('We cannot find this order');
});

test('no connection while somebody cancels: the page stays and says so', async ({ page, context }) => {
  const order = await open(page);
  await button(page, 'Cancel order').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await context.setOffline(true);
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Please try again');
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(1000); // a refresh would have taken the page away by now
  await expect(news(page)).toContainText('We have your order');
  await context.setOffline(false);
  expect(await read(order)).toMatchObject({ status: 'NEW' });
});

test('only the answer is lost: the page says that it is cancelled, and nothing about an error', async ({ page }) => {
  await open(page);
  await button(page, 'Cancel order').click();
  await page.route('**/en/orders/**', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    await route.abort();
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel order' }).click();
  await expect(news(page)).toContainText('This order was cancelled');
  await expect(page.getByRole('main').getByRole('alert')).toBeHidden(); // empty
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // the button is gone
});

test('the network is silent while somebody cancels: the dialog lets go again, and nothing happens twice', async ({
  page,
}) => {
  await page.clock.install();
  const order = await open(page);
  await button(page, 'Cancel order').click();
  await page.route('**/en/orders/**', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch(); // it arrives, and nobody hears of it
  });
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect.poll(async () => (await read(order)).status).toBe('CANCELLED');
  await page.clock.fastForward(16_000);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Please try again');
  await page.reload();
  await expect(news(page)).toContainText('This order was cancelled');
});

// A day is never torn between two lines, and with letters twice as large the longest one is wider than a phone
test('wherever it is said when something arrives, the longest day still fits in very large letters', async ({
  page,
}) => {
  const { token } = await waitingOrder({ status: 'NEW' });
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.setViewportSize({ width: 360, height: 600 });
  for (const address of ['/en/shop', '/en/shop/the-rose-box', '/en/checkout', `/en/orders/${token}`]) {
    await page.goto(address, { waitUntil: 'networkidle' });
    const text = page.getByText(/between \d+/).first();
    const end = await text.evaluate((element) => {
      document.documentElement.style.fontSize = '200%';
      element.textContent = 'on Wednesday,\u00a030\u00a0September';
      const words = document.createRange();
      words.selectNodeContents(element);
      return words.getBoundingClientRect().right;
    });
    expect.soft(end, address).toBeLessThanOrEqual(360 - 18); // the margin of the page
  }
});
