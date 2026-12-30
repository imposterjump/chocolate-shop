import { type Browser, expect, type Page, test } from '@playwright/test';
import { chocolate, db, waitingOrder } from './database';
import { choose, kept } from './kept-cart';
import { stateOf } from './team';
import { rememberShop, set } from './whole-shop';

// What the owner saves is what customers see. These tests change the shop for everybody, so they run alone, after all others

const SOON = 31_000;
const made: string[] = [];
const madeExtras: string[] = [];
const places = new Map<string, number | null>();

test.beforeAll(async () => {
  for (const { id, stagePosition } of await db.product.findMany()) places.set(id, stagePosition);
});
// At once: the next test counts the chocolates of the shop
test.afterEach(async () => {
  await db.product.deleteMany({ where: { id: { in: made.splice(0) } } });
  await db.extra.deleteMany({ where: { id: { in: madeExtras.splice(0) } } });
});
test.afterAll(async () => {
  await db.product.updateMany({ data: { stagePosition: null } });
  for (const [id, stagePosition] of places) await db.product.update({ where: { id }, data: { stagePosition } });
  await db.$disconnect();
});

/** The owner at another place, with the editor of this chocolate open. */
async function editor(browser: Browser, id: string) {
  const page = await (await browser.newContext({ storageState: stateOf('owner') })).newPage();
  await page.goto(`/en/admin/items/${id}`);
  const save = async () => {
    await page.locator('.bar').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.toast')).toContainText('Saved');
    await expect(page.locator('.bar')).toBeEmpty(); // "Saved" may still be there from the time before
  };
  return { page, save, field: (name: string) => page.getByLabel(name, { exact: true }) };
}
/** A customer looks at a new chocolate and has chosen two of it. */
async function customer(page: Page) {
  const item = await chocolate({ isVisible: true });
  made.push(item.id);
  await page.clock.install();
  await page.goto(`/en/shop/${item.slug}`);
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(page.locator('.bar')).toContainText('310');
  return item;
}

test('a new price reaches a page that is open, also its button', async ({ page, browser }) => {
  const { id } = await customer(page);
  const owner = await editor(browser, id);
  await owner.field('Price').fill('160.25');
  await owner.field('Old price').fill('180');
  await owner.save();
  await page.clock.fastForward(SOON);
  await expect(page.locator('.bar')).toContainText('320.50');
  await expect(page.locator('main')).toContainText('160.25');
});

test('hidden while somebody looks at it: they are told, and see the others', async ({ page, browser }) => {
  const { id } = await customer(page);
  const owner = await editor(browser, id);
  await owner.field('Visible in the shop').uncheck();
  await owner.save();
  await page.clock.fastForward(SOON);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This chocolate is no longer in the shop');
  await expect(page.locator('.tile')).toHaveCount(6);
});

test('the longest name with three extras: two lines of details in the cart, every word before ordering', async ({
  page,
}) => {
  const nameEn = 'The Great Midnight Collection of Date, Saffron and Rosewater';
  const nameAr = 'مجموعة منتصف الليل الكبرى من تمر وزعفران وماء الورد الفاخر';
  const item = await chocolate({ nameEn, nameAr, hasPlaque: true });
  const third = await db.extra.create({
    data: { nameEn: 'Handwritten envelope', nameAr: 'ظرف بخط اليد', priceFils: 900 },
  });
  made.push(item.id);
  madeExtras.push(third.id);
  const extras = await db.extra.findMany({ where: { isAvailable: true } });
  expect(extras).toHaveLength(3);
  await db.product.update({ where: { id: item.id }, data: { isVisible: true } });
  const line = { slug: item.slug, inscription: 'Sara', extras: extras.map(({ id }) => ({ extraId: id })) };
  await kept(page, [line, { slug: 'the-rose-box' }]);
  for (const [language, name] of [
    ['en', nameEn],
    ['ar', nameAr],
  ] as const) {
    await page.goto(`/${language}/cart`);
    const first = page.locator('.cart .line').first();
    await expect(first).toContainText(name);
    const rows = await first
      .locator('p')
      .evaluate((el) => el.clientHeight / Number.parseFloat(getComputedStyle(el).lineHeight));
    expect(Math.round(rows)).toBeLessThanOrEqual(2);
    await expect(page.locator('.cart .bar .btn')).toBeInViewport({ ratio: 1 });
    await page.goto(`/${language}/checkout`);
    await page.locator('.look summary').click();
    const packed = page.locator('.look li').first();
    for (const extra of extras) await expect(packed).toContainText(language === 'en' ? extra.nameEn : extra.nameAr);
    await expect(packed).toContainText('Sara');
  }
});

test('set to 0 on the stock page: whoever looks at it is told, and sees what is ready', async ({ page, browser }) => {
  const { nameEn } = await customer(page);
  const staff = await (await browser.newContext({ storageState: stateOf('staff') })).newPage();
  await staff.goto('/en/admin/stock');
  await staff.getByRole('group', { name: nameEn }).getByRole('textbox').fill('0');
  await staff.locator('.bar').getByRole('button', { name: 'Save' }).click();
  await expect(staff.locator('.toast')).toContainText('Saved');
  await expect(staff.getByRole('listitem').filter({ hasText: nameEn })).toContainText('Sold out');
  await page.clock.fastForward(SOON);
  await expect(page.locator('main')).toContainText('Sold out today. These are ready:');
});

test('the list follows: a new price, the last boxes, sold out, and gone', async ({ page }) => {
  const { id, nameEn } = await chocolate({ isVisible: true });
  made.push(id);
  const change = async (data: Parameters<typeof db.product.update>[0]['data']) => {
    await db.product.update({ where: { id }, data });
    await page.clock.fastForward(SOON);
  };
  await page.clock.install();
  await page.goto('/en/shop');
  const row = page.locator('.list > li').filter({ hasText: nameEn });
  await row.getByRole('button', { name: /^Add/ }).click();
  await row.getByRole('button', { name: 'One more' }).click();
  await change({ priceFils: 16_025 });
  await expect(row).toContainText('160.25');
  await change({ stock: 1 });
  await expect(row).toContainText('Only 1 box left');
  await expect(row.locator('output')).toHaveText('2'); // it stays in the cart, and the cart says how it goes on
  await expect(row.getByRole('button', { name: 'One more' })).toHaveAttribute('aria-disabled', 'true');
  await change({ stock: 0 });
  await expect(row).toContainText('Sold out');
  await expect(row.getByRole('button')).toHaveCount(0);
  await change({ isVisible: false });
  await expect(row).toHaveCount(0);
  await expect(page.locator('.list > li')).toHaveCount(6);
});

test('below the boxes stand two others, one, or only the way to all of them', async ({ page }) => {
  const others = (await db.product.findMany({ where: { isVisible: true, stagePosition: null } })).map(({ id }) => id);
  const show = (ids: string[], isVisible: boolean) =>
    db.product.updateMany({ where: { id: { in: ids } }, data: { isVisible } });
  const tiles = page.locator('.tile');
  const wayOn = page.getByRole('link', { name: 'See all chocolates' });
  try {
    await page.goto('/en');
    await expect(page.getByRole('heading', { name: 'More chocolates' })).toBeVisible();
    await expect(tiles).toHaveCount(2);
    await show(others.slice(1), false);
    await page.reload();
    await expect(tiles).toHaveCount(1);
    await expect(wayOn).toHaveCount(1);
    await expect(wayOn).toBeVisible();
    await show(others, false);
    await page.reload();
    await expect(tiles).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'More chocolates' })).toHaveCount(0);
    await wayOn.click();
    await expect(page.locator('.list > li')).toHaveCount(4);
  } finally {
    await show(others, true);
  }
});

test.describe('what the owner sets for the whole shop', () => {
  let undo: () => Promise<unknown>;
  test.beforeAll(async () => {
    undo = await rememberShop();
  });
  test.afterEach(() => undo());

  test('orders paused, only pickup, no time at all: the chocolate says what is possible', async ({ page }) => {
    const main = page.getByRole('main');
    const button = page.getByRole('button', { name: /^Add to cart/ });
    await set({ acceptingOrders: false });
    await page.goto('/en/shop/the-evening-box');
    await expect(main).toContainText('We are not taking new orders right now.');
    await expect(main).not.toContainText('24 hours');
    await expect(button).toHaveCount(0);
    // Sold out as well: nothing is offered instead that nobody can order
    const { id, slug } = await chocolate({ isVisible: true, stock: 0 });
    made.push(id);
    await page.goto(`/en/shop/${slug}`);
    await expect(main).toContainText('We are not taking new orders right now.');
    await expect(main).not.toContainText('These are ready');
    await page.goto('/en/shop');
    await expect(main).toContainText('We are not taking new orders right now.');
    await expect(main.getByRole('button')).toHaveCount(0);

    await page.goto('/en/shop/the-evening-box');
    await set({ acceptingOrders: true });
    await db.timeWindow.updateMany({ data: { maxOrders: 0 } });
    await page.reload();
    await expect(main).toContainText('We cannot deliver at the moment, but you can pick it up at a branch.');
    await expect(button).toBeVisible();

    const [first] = await db.branch.findMany({ orderBy: { position: 'asc' } });
    await db.branch.updateMany({ where: { id: { not: first?.id } }, data: { isActive: false } });
    await page.reload();
    await expect(main).toContainText('you can pick it up at a branch.'); // one is enough

    await db.branch.updateMany({ data: { isActive: false } });
    await page.reload();
    await expect(main).toContainText('We cannot offer a delivery time at the moment.');
    await expect(main.getByRole('link', { name: '+971 4 000 0000' })).toBeVisible();
    await expect(button).toHaveCount(0);
  });

  test('a shop without WhatsApp: there is still somebody to call, in the menu, in the footer, on an order', async ({
    page,
  }) => {
    await set({ whatsapp: null });
    const order = await waitingOrder({ status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null });
    await page.goto(`/en/orders/${order.token}`);
    for (const place of ['#help', '.footer']) {
      await expect(page.locator(place).locator('a[href="tel:+97140000000"]')).toBeVisible();
    }
    await page.locator('.menu-button').click();
    await expect(page.locator('.menu a[href="tel:+97140000000"]')).toBeVisible();
    await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    await db.order.delete({ where: { id: order.id } });
    await db.customer.delete({ where: { id: order.customerId } });
  });

  test('orders paused: the cart keeps everything and says so instead of "Checkout"', async ({ page }) => {
    await kept(page, [{ slug: 'the-rose-box' }]);
    await set({ acceptingOrders: false });
    await page.goto('/en/cart');
    await expect(page.locator('.cart .line')).toContainText('The Rose Box');
    await expect(page.locator('.total')).toContainText('AED 185'); // the page is complete, nothing moves any more
    const sentence = page.locator('.cart .bar').getByText('We are not taking new orders right now. Your cart is safe.');
    const [said, sum] = [await sentence.boundingBox(), await page.locator('.cart .total').boundingBox()];
    expect((said?.y ?? 0) + (said?.height ?? 0)).toBeLessThanOrEqual(sum?.y ?? 0); // on a line of its own, not squeezed beside it
    await expect(page.locator('.cart').getByRole('link', { name: 'Checkout' })).toHaveCount(0);
  });

  test('the checkout asks only what there is to choose, and says what is gone', async ({ page }) => {
    const wrong = page.locator('[data-wrong]');
    const branches = await db.branch.findMany({ orderBy: { position: 'asc' } });
    const [first = '', second = ''] = branches.map(({ nameEn }) => nameEn);
    await kept(page, [{ slug: 'the-rose-box' }]);
    await page.goto('/en/checkout');
    await choose(page.getByRole('radio', { name: 'Sharjah' }));
    await set({ emirates: ['DUBAI', 'AJMAN'] });
    await page.reload();
    await expect(wrong).toHaveText('We do not deliver to Sharjah at the moment.');
    await expect(page.getByRole('group', { name: 'Emirate' }).getByRole('radio', { checked: true })).toHaveCount(0);

    await choose(page.getByRole('radio', { name: /^Pickup/ }));
    await choose(page.getByRole('radio', { name: new RegExp(`^${first}`) }));
    await db.branch.updateMany({ where: { nameEn: first }, data: { isActive: false } });
    await page.reload();
    await expect(wrong).toHaveCount(1);
    await expect(page.locator('.asks').getByRole('link', { name: 'Open the map' })).toHaveCount(2);
    await choose(page.getByRole('radio', { name: new RegExp(`^${second}`) }));
    await expect(wrong).toHaveCount(0);
    // The only one is left: it never takes the place of the chosen one by itself
    await db.branch.updateMany({ where: { nameEn: { not: first } }, data: { isActive: false } });
    await db.branch.updateMany({ where: { nameEn: first }, data: { isActive: true } });
    await page.reload();
    await expect(page.locator('.asks')).toContainText(first);
    await expect(wrong).toHaveText('Pickup at this branch is not possible at the moment. Please choose again.');
    await choose(page.getByRole('radio', { name: new RegExp(`^${first}`) }));
    await expect(wrong).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.asks')).toContainText(first);
    await expect(page.getByRole('radio', { name: new RegExp(`^${first}`) })).toHaveCount(0); // nothing to choose

    await db.branch.updateMany({ data: { isActive: false } });
    await set({ emirates: ['DUBAI'] });
    await page.reload();
    await expect(page.getByRole('radio', { name: /^Pickup/ })).toHaveCount(0);
    await expect(page.getByLabel('Area', { exact: true })).toBeVisible();
    await expect(wrong).toHaveText([/^Pickup at this branch/, 'We do not deliver to Sharjah at the moment.']);
    await choose(page.getByRole('radio', { name: 'Dubai' }));
    await page.getByLabel('Area', { exact: true }).fill('Al Safa');
    await page.getByRole('button', { name: 'Place order' }).click(); // the first press only leads there
    await expect(wrong).toBeFocused();
    await page.getByRole('button', { name: 'Place order' }).click(); // what was read is no mistake any more
    await expect(wrong).toHaveCount(0);
    await expect(page.getByLabel('Street, building and flat')).toBeFocused();
    await page.goto('/en/cart');
    await expect(page.locator('.total')).toContainText('AED 185'); // the cart asks for a delivery again
    await page.goto('/en/checkout');
    await expect(page.getByRole('group', { name: 'Emirate' })).toHaveCount(0);

    await choose(page.getByRole('radio', { name: 'Choose a day and time' }));
    await choose(page.getByRole('group', { name: 'Day' }).getByRole('radio').nth(1));
    await choose(page.getByRole('group', { name: 'Time' }).getByRole('radio').nth(1));
    const [chosen] = await db.timeWindow.findMany({ orderBy: { startMinute: 'asc' }, skip: 1, take: 1 });
    await db.timeWindow.update({ where: { id: chosen?.id }, data: { maxOrders: 0 } });
    await page.reload();
    await expect(wrong).toHaveText('This time is no longer available. Please choose another one.');
    await choose(page.getByRole('group', { name: 'Day' }).getByRole('radio').nth(1));
    await expect(wrong).toHaveCount(0);

    await db.timeWindow.updateMany({ data: { maxOrders: 0 } });
    await page.reload();
    await expect(wrong.first()).toContainText('We cannot offer a delivery time at the moment.');
    await set({ acceptingOrders: false });
    await page.reload();
    await expect(page.getByRole('main')).toContainText('We are not taking new orders right now.');
    await expect(page.locator('form')).toHaveCount(0);
  });

  test('free delivery without waiting and without a branch: "About us" leaves out what there is not', async ({
    page,
  }) => {
    await set({ deliveryFeeFils: 0, deliveryHoursAhead: 0 });
    await db.branch.updateMany({ data: { isActive: false } });
    await page.goto('/en/about');
    await expect(page.locator('dt')).toHaveText(['We deliver to', 'Fee', 'Times']);
    await expect(page.locator('dd').nth(1)).toHaveText('Free');
    await expect(page.getByRole('link', { name: 'Open the map' })).toHaveCount(0);
    await page.goto('/en');
    await expect(page.getByRole('heading', { name: 'From our kitchen to your door' })).toBeVisible();
    await expect(page.getByText('You can also pick up your order')).toHaveCount(0);
  });
});

test('a place on the landing page that is taken: the two boxes swap', async ({ page, browser }) => {
  const rose = await db.product.findUniqueOrThrow({ where: { slug: 'the-rose-box' } });
  const owner = await editor(browser, rose.id);
  const boxes = page.getByRole('group', { name: 'Our boxes' }).locator('[aria-pressed]');
  await owner.page.getByRole('radio', { name: /^Place 1/ }).check();
  await owner.save();
  await page.goto('/en');
  await expect(boxes).toHaveText([/Rose/, /Evening/, /Garden/, /Saffron/]);

  await owner.page.getByRole('radio', { name: /^Place 2/ }).check();
  await owner.save();
  await page.reload();
  await expect(boxes).toHaveText([/Evening/, /Rose/, /Garden/, /Saffron/]);
});
