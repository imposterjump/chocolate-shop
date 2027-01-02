import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { unseen } from './covered';
import { chocolate, db } from './database';
import { choose } from './kept-cart';

// The whole way of a guest, from the landing page to the order and back to it. Only through the pages, in both
// languages. The cases in between stand in the tests of each page. Boxes are really sold, so these tests run alone

const mail = '@order.example.com';
const said = 'Happy birthday, مبروك';
let email: string;
let boxes: Awaited<ReturnType<typeof chocolate>>[];
let t: ReturnType<typeof wordsOf>;

/** The texts of the page, as the customer reads them. */
function wordsOf(language: string) {
  const file = (name: string) => JSON.parse(readFileSync(`messages/${language}/${name}.json`, 'utf8'));
  return {
    language,
    checkout: file('checkout'),
    order: file('order'),
    item: file('item'),
    cart: file('cart'),
    common: file('common'),
  };
}

test.beforeEach(async ({ page, locale }, { testId }) => {
  t = wordsOf(locale?.startsWith('ar') ? 'ar' : 'en');
  email = `${testId}${mail}`;
  boxes = [await chocolate({ isVisible: true, hasPlaque: true }), await chocolate({ isVisible: true })]; // 155 each
  await page.goto('/'); // the shop chooses the language itself
  await expect(page).toHaveURL(`/${t.language}`);
});
test.afterEach(async () => {
  await db.order.deleteMany({ where: { contactEmail: { endsWith: mail } } });
  await db.customer.deleteMany({ where: { email: { endsWith: mail } } });
  await db.product.deleteMany({ where: { id: { in: boxes.map(({ id }) => id) } } });
});
test.afterAll(() => db.$disconnect());

const main = (page: Page) => page.getByRole('main');
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const orders = () => db.order.findMany({ where: { contactEmail: email }, orderBy: { placedAt: 'asc' } });
const stock = () =>
  Promise.all(boxes.map(async ({ id }) => (await db.product.findUniqueOrThrow({ where: { id } })).stock));

/** From the first page or the cart to all of them, there its photo and name, then "Add to cart". The cart opens. */
async function add(page: Page, n: number, wish?: () => Promise<void>) {
  const way = new RegExp(`^(${t.common.do.seeAll}|${t.cart.continue})$`);
  await main(page).getByRole('link', { name: way }).click();
  await expect(page).toHaveURL(`/${t.language}/shop`);
  await main(page).getByRole('link', { name: boxes[n]?.nameEn }).click();
  await expect(title(page)).toHaveText(boxes[n]?.nameEn ?? '');
  await wish?.();
  await page.getByRole('button', { name: new RegExp(`^${t.item.add}`) }).click();
  await expect(page).toHaveURL(`/${t.language}/cart`);
  await expect(main(page)).toContainText(boxes[n]?.nameEn ?? '');
}

/** From the cart to the checkout, and who orders. */
async function checkout(page: Page) {
  await page.getByRole('link', { name: t.cart.checkout, exact: true }).click();
  await expect(page).toHaveURL(`/${t.language}/checkout`);
  await field(page, t.checkout.who.name).fill('Sara Ahmed');
  await field(page, t.checkout.who.mobile).fill(`050${email.replace(/\D/g, '').padEnd(7, '7').slice(0, 7)}`);
  await field(page, t.checkout.who.email).fill(email);
}
async function address(page: Page) {
  await field(page, t.checkout.where.area).fill('Al Safa');
  await field(page, t.checkout.where.line).fill('Street 12, Villa 3');
}
async function place(page: Page) {
  const press = page.getByRole('button', { name: new RegExp(`^${t.checkout.place}`) });
  await expect(press).not.toHaveAttribute('aria-busy');
  await press.click();
}
/** On the page of the order, or of its payment, and it listens. */
async function isAt(page: Page, place: string) {
  await expect(page).toHaveURL(new RegExp(`/${t.language}/${place}/[\\w-]{20,}$`));
  await page.waitForLoadState('networkidle');
}

test('two boxes with a name and a card, in cash. Found again on another phone, and cancelled', async ({
  page,
  browser,
  baseURL,
}) => {
  await add(page, 0, async () => {
    await page.locator('details summary').click();
    await field(page, t.item.plaque.label).fill('سارة');
    await page.locator('details').getByRole('checkbox').last().check(); // the greeting card
    await page.locator('details').getByRole('textbox').last().fill(said);
  });
  await add(page, 1);
  await checkout(page);
  await address(page);
  await place(page);

  await isAt(page, 'orders');
  await expect(title(page)).toHaveText(t.order.thanks.replace('{name}', 'Sara'));
  for (const words of ['سارة', said, ...boxes.map(({ nameEn }) => nameEn), 'Street 12, Villa 3']) {
    await expect(main(page)).toContainText(words);
  }
  const [order] = await orders();
  if (!order) throw new Error('no order');
  // 2 × 155, the greeting card 8, the delivery 30
  expect(order).toMatchObject({ status: 'NEW', paymentMethod: 'CASH', totalFils: 34_800, locale: t.language });
  expect(+order.dueFrom - +order.placedAt).toBeGreaterThanOrEqual(24 * 3_600_000);
  expect(await stock()).toEqual([13, 13]);
  await page.goto(`/${t.language}/cart`);
  await expect(main(page)).toContainText(t.cart.emptyTitle);

  const other = await browser.newContext({ baseURL });
  const phone = await other.newPage();
  await phone.goto(`/${t.language}/orders`, { waitUntil: 'networkidle' });
  await field(phone, t.order.find.number).fill(String(order.number));
  await field(phone, t.checkout.who.email).fill(email);
  await button(phone, t.order.find.do).click();
  await expect(phone).toHaveURL(`/${t.language}/orders/${order.token}`);
  await button(phone, t.order.change.cancel).click();
  await phone.getByRole('dialog').getByRole('button', { name: t.order.change.cancel, exact: true }).click();
  await expect(main(phone)).toContainText(t.order.status.CANCELLED);
  expect(await stock()).toEqual([14, 14]);
  await other.close();
});

test('with the keyboard alone, and whatever has the focus can be seen', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari goes to links with the keys only when somebody has switched that on');
  const goTo = async (place: Locator) => {
    for (let n = 0; n < 60; n++) {
      if (await place.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press('Tab');
      await expect.poll(() => unseen(page)).toBe('');
    }
    throw new Error(`The keys do not lead to ${place}`);
  };
  const press = async (place: Locator) => {
    await goTo(place);
    await page.keyboard.press('Enter');
  };
  const type = async (label: string, words: string) => {
    await goTo(field(page, label));
    await page.keyboard.type(words);
  };
  await press(main(page).getByRole('link', { name: t.common.do.seeAll, exact: true }));
  await expect(page).toHaveURL(`/${t.language}/shop`);
  await press(main(page).getByRole('link', { name: boxes[0]?.nameEn }));
  await expect(title(page)).toBeFocused();
  await press(page.getByRole('button', { name: new RegExp(`^${t.item.add}`) }));
  await expect(page).toHaveURL(`/${t.language}/cart`);
  await press(page.getByRole('link', { name: t.cart.checkout, exact: true }));
  await expect(page).toHaveURL(`/${t.language}/checkout`);
  await type(t.checkout.where.area, 'Al Safa');
  await type(t.checkout.where.line, 'Street 12, Villa 3');
  await type(t.checkout.who.name, 'Sara Ahmed');
  await type(t.checkout.who.mobile, `050${email.replace(/\D/g, '').padEnd(7, '7').slice(0, 7)}`);
  await type(t.checkout.who.email, email);
  const order = page.getByRole('button', { name: new RegExp(`^${t.checkout.place}`) });
  await expect(order).not.toHaveAttribute('aria-busy');
  await press(order);
  await isAt(page, 'orders');
  await expect(title(page)).toHaveText(t.order.thanks.replace('{name}', 'Sara'));
  expect(await orders()).toMatchObject([{ status: 'NEW', totalFils: 18_500 }]);
});

test('a browser that keeps nothing, draws nothing and cannot notify, and no connection in the middle', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await page.addInitScript(() => {
    const value = () => {
      throw new DOMException('refused', 'SecurityError');
    };
    for (const name of ['getItem', 'setItem', 'removeItem']) Object.defineProperty(Storage.prototype, name, { value });
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
    for (const name of ['Notification', 'PushManager']) Reflect.deleteProperty(window, name);
  });
  await page.reload();
  await add(page, 0);
  await checkout(page);
  await context.setOffline(true);
  await address(page);
  await place(page);
  await expect(page.getByText(t.checkout.noAnswer)).toBeVisible();
  expect(await orders()).toEqual([]);
  await context.setOffline(false);
  await place(page);
  await isAt(page, 'orders');
  await expect(title(page)).toHaveText(t.order.thanks.replace('{name}', 'Sara'));
  expect(await orders()).toMatchObject([{ status: 'NEW', addressLine: 'Street 12, Villa 3' }]);
  expect(errors).toEqual([]);
});

test('picked up at one of the branches, without a fee', async ({ page }) => {
  await add(page, 0);
  await checkout(page);
  await choose(page.getByRole('radio', { name: new RegExp(`^${t.checkout.way.pickup}`) }));
  const [, branch] = await db.branch.findMany({ where: { isActive: true }, orderBy: { position: 'asc' } });
  const [name, where] = t.language === 'ar' ? [branch?.nameAr, branch?.addressAr] : [branch?.nameEn, branch?.addressEn];
  await choose(page.getByRole('radio', { name: new RegExp(`^${name}`) }));
  await place(page);
  await isAt(page, 'orders');
  await expect(main(page)).toContainText(where ?? '');
  await expect(main(page)).toContainText(t.order.pay.cashPickup);
  expect(await orders()).toMatchObject([{ branchId: branch?.id, deliveryFeeFils: 0, totalFils: 15_500 }]);
  if ((page.viewportSize()?.width ?? 0) >= 901) return; // there the header has all its links
  // The arrow leads on to the chocolates, not back into the checkout
  await page.getByRole('banner').getByRole('link', { name: t.common.nav.back, exact: true }).click();
  await expect(page).toHaveURL(`/${t.language}/shop`);
});

test('by card: declined, then something is changed, then paid', async ({ page }) => {
  await add(page, 0);
  await checkout(page);
  await address(page);
  await choose(page.getByRole('radio', { name: t.checkout.how.card, exact: true }));
  await place(page);
  await isAt(page, 'checkout/pay');
  const number = page.locator('.card .input').first();
  await number.fill('4000 0000 0000 0002');
  await button(page, t.checkout.pay.pay).click();
  await expect(page.locator('.bar [role=alert]')).toHaveText(t.checkout.pay.declined);

  await page.goBack();
  await expect(page).toHaveURL(`/${t.language}/checkout`);
  await expect(field(page, t.checkout.where.area)).toHaveValue('Al Safa'); // nothing is typed twice
  await field(page, t.checkout.where.line).fill('Street 14, Villa 1');
  await expect(page.getByRole('radio', { name: t.checkout.how.card, exact: true })).toBeChecked();
  await place(page);
  await isAt(page, 'checkout/pay');
  await button(page, t.checkout.pay.pay).click();
  await isAt(page, 'orders');
  await expect(main(page)).toContainText('Street 14, Villa 1');
  await expect(main(page)).toContainText(t.order.pay.card);
  expect(await orders()).toMatchObject([
    { status: 'CANCELLED', paymentStatus: 'UNPAID' },
    { status: 'NEW', paymentStatus: 'PAID', totalFils: 18_500, addressLine: 'Street 14, Villa 1' },
  ]);
  expect(await stock()).toEqual([13, 14]); // one box, not two
});
