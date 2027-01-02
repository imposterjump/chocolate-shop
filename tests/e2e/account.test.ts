import { expect, type Page, test } from '@playwright/test';
import { arrived, forgetCustomers, signedIn } from './customer';
import { db, waitingOrder } from './database';
import { kept } from './kept-cart';

// Somebody who comes back: their account, and everything the shop knows already. Each has an account of their own

test.afterAll(async () => {
  await forgetCustomers();
  await db.$disconnect();
});
const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const box = async (more = {}) => {
  const { id } = await db.product.findUniqueOrThrow({ where: { slug: 'the-rose-box' } });
  const names = { nameEn: 'The Rose Box', nameAr: 'علبة الورد' };
  return { productId: id, ...names, quantity: 2, unitPriceFils: 15_500, lineTotalFils: 31_000, ...more };
};
const GONE = { nameEn: 'The Old Box', nameAr: 'العلبة القديمة', quantity: 1, unitPriceFils: 1, lineTotalFils: 1 };
const lines = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('cart') ?? '{}').lines ?? []);

test('an earlier order again: what is there is in the cart, what is not is named once', async ({ page }) => {
  const lina = await signedIn(page);
  await arrived(lina, { items: { create: [await box({ inscription: 'Sara' }), GONE] } });
  await page.goto('/en/account');
  await expect(main(page).getByRole('listitem').first()).toContainText('2 × The Rose Box and The Old Box');
  await button(page, 'Order it again').click();
  await expect(page).toHaveURL('/en/cart');
  await expect(main(page)).toContainText('We could not add: The Old Box.');
  await expect(main(page).locator('.line')).toHaveCount(1);
  expect(await lines(page)).toMatchObject([{ quantity: 2, inscription: 'Sara' }]);
  await page.reload();
  await expect(page.locator('.total')).toContainText('AED');
  await expect(main(page)).not.toContainText('We could not add');
});

test('nothing of it is left: it says so and stays here', async ({ page }) => {
  await arrived(await signedIn(page), { items: { create: [GONE] } });
  await page.goto('/en/account');
  await button(page, 'Order it again').click();
  await expect(main(page)).toContainText('We could not add: The Old Box.');
  await expect(main(page).getByRole('link', { name: 'See all chocolates' })).toBeVisible();
  await expect(main(page).locator(':focus')).toContainText('We could not add'); // the button is gone
  await expect(page).toHaveURL('/en/account');
  expect(await lines(page)).toEqual([]);
});

test('back again: the boxes are there as always, and the last order is one tap away', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'wide screens have "My orders" in the header');
  await arrived(await signedIn(page), { items: { create: [await box()] } });
  for (let visit = 0; visit < 2; visit++) {
    await page.goto('/en');
    await expect(page.locator('.shelf .btn')).toBeVisible();
    await expect(page.locator('.stage')).not.toContainText('Lina'); // somebody else may be looking
  }
  await expect(page.locator('.mine').getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/en/account');
  await button(page, 'Repeat last order').click();
  await expect(page).toHaveURL('/en/cart');
  expect(await lines(page)).toMatchObject([{ quantity: 2 }]);
});

test('a guest on the same phone is known too, and nothing of the order is left: it says so there', async ({
  page,
  baseURL,
  isMobile,
}) => {
  test.skip(!isMobile, 'wide screens have "My orders" in the header');
  const { token } = await arrived(await signedIn(page), { items: { create: [GONE] } });
  await page.context().clearCookies({ name: 'better-auth.session_token' });
  await page.context().addCookies([{ name: 'orders', value: token, url: baseURL }]);
  await page.goto('/en');
  await button(page, 'Repeat last order').click();
  await expect(page.locator('.mine')).toContainText('We could not add: The Old Box.');
  await expect(page.locator('.mine').getByRole('link', { name: 'See all chocolates' })).toBeVisible();
  await expect(page).toHaveURL('/en');
});

test('the checkout is filled in, and what is typed wins', async ({ page }) => {
  const lina = await signedIn(page);
  await arrived(lina, { emirate: 'SHARJAH', area: 'Al Majaz', addressLine: 'Tower 3, 1204', driverNote: 'Ring twice' });
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.goto('/en/checkout');
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await expect(field('Name')).toHaveValue('Lina Haddad');
  await expect(field('Mobile')).toHaveValue('+971 50 123 4567');
  await expect(field('Email')).toHaveValue(lina.email);
  await expect(field('Area')).toHaveValue('Al Majaz');
  await expect(field('Street, building and flat')).toHaveValue('Tower 3, 1204');
  await expect(page.locator('form')).not.toContainText('Ring twice');
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  await field('Name').fill('Lina H.');
  await page.reload();
  await expect(field('Name')).toHaveValue('Lina H.');
  await expect(field('Area')).toHaveValue('Al Majaz');
});

test('a code of the account counts with one tap', async ({ page }) => {
  const lina = await signedIn(page);
  const names = [`E2E${lina.id.slice(-8)}`, `E2EBIG${lina.id.slice(-8)}`].map((name) => name.toUpperCase());
  const [code, big] = await Promise.all(
    [0, 90_000].map((minSubtotalFils, n) =>
      db.discountCode.create({
        data: { code: names[n] ?? '', type: 'PERCENT', value: 10, assignedOnly: true, minSubtotalFils },
      }),
    ),
  );
  for (const { id } of [code, big] as { id: string }[]) {
    await db.customerCode.create({ data: { customerId: lina.id, discountCodeId: id } });
  }
  try {
    await page.goto('/en/account');
    await expect(main(page)).toContainText('10% off');
    await main(page)
      .getByRole('listitem')
      .filter({ hasText: names[0] })
      .getByRole('button', { name: 'Use it' })
      .click();
    const ready = main(page).getByRole('link', { name: 'It is ready. Choose your chocolates.' });
    await expect(ready).toBeVisible();
    await expect(main(page).locator(':focus')).toHaveText('It is ready. Choose your chocolates.'); // the button is gone
    await page.evaluate(() => sessionStorage.clear());
    await kept(page, [{ slug: 'the-rose-box' }]);
    await page.goto('/en/checkout');
    // The one that fits stands before the first question, and only there
    const [fits, below] = [page.locator('.own-codes .option'), page.locator('.sums .option')];
    const use = fits.getByRole('button', { name: 'Use it' });
    await expect(fits).toHaveText(new RegExp(`${names[0]}.*10% off`));
    await expect(use).toBeInViewport({ ratio: 1 });
    await expect(below).toHaveCount(1);
    await expect(below).toContainText(`${names[1]}`);
    await expect(below).toContainText('AED 900'); // from how much, and what is missing
    await expect(below.getByRole('button')).toHaveCount(0);
    await use.dblclick(); // the second press takes nothing away again
    await expect(fits).toContainText('−15.50');
    await expect(fits.locator(':focus')).toHaveCount(1); // the button that was pressed is gone
    await expect(page.locator('.sums')).toContainText('Discount');
    await expect(below).toHaveCount(0);
    await button(page, 'Remove').click();
    await expect(use).toBeVisible();
    await expect(below).toHaveCount(1);

    await db.discountCode.update({ where: { code: names[0] }, data: { isActive: false } });
    await use.click();
    await expect(fits.getByRole('alert')).not.toBeEmpty(); // why it does not work any more
    await expect(page.locator('.sums .input')).toHaveCount(0); // and not a second time where one types a code
    await button(page, 'I have a discount code').click();
    await page.locator('.sums .input').fill(names[0] ?? '');
    await button(page, 'Apply').click();
    await expect(page.locator('.sums').getByRole('alert')).not.toBeEmpty(); // unless it was typed there
  } finally {
    await db.discountCode.deleteMany({ where: { code: { in: names } } });
  }
});

test('from one code of the account to another the focus goes along, and a refused order leads to its code', async ({
  page,
}) => {
  const lina = await signedIn(page);
  const [small, large] = await Promise.all(
    [10, 20].map((value) =>
      db.discountCode.create({
        data: {
          code: `E2E${value}${lina.id.slice(-8)}`.toUpperCase(),
          type: 'PERCENT',
          value,
          assignedOnly: true,
          customers: { create: { customerId: lina.id } },
        },
      }),
    ),
  );
  const row = ({ code = '' } = {}) => page.locator('.own-codes .option').filter({ hasText: code });
  try {
    await arrived(lina, { emirate: 'DUBAI', area: 'Al Safa', addressLine: 'Villa 7' });
    await kept(page, [{ slug: 'the-rose-box' }]);
    await page.goto('/en/checkout');
    for (const [code, saved] of [
      [small, '−15.50'],
      [large, '−31'],
      [small, '−15.50'],
    ] as const) {
      await row(code).getByRole('button', { name: 'Use it' }).click();
      await expect(row(code)).toContainText(saved);
      await expect(row(code).locator(':focus')).toHaveCount(1); // the button that was pressed is gone
    }

    // Used before as a guest, with the same mobile. Their account does not know it, so the code stays there
    const asGuest = { contactEmail: lina.email, contactPhone: '+971501234567', discountCodeId: small?.id ?? null };
    const over = { status: 'DELIVERED', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;
    await waitingOrder({ ...asGuest, ...over });
    await page.getByRole('button', { name: /^Place order/ }).click();
    await expect(row(small).getByRole('alert')).toHaveText('You have used this code already.');
    await expect(row(small).getByRole('alert')).toBeFocused(); // at the top of a long page, and the button at its end
    await expect(row(small).getByRole('alert')).toBeInViewport({ ratio: 1 });

    await row(large).getByRole('button', { name: 'Use it' }).click();
    await expect(row(large)).toContainText('−31');
    await db.discountCode.update({ where: { id: large?.id }, data: { isActive: false } });
    await page.getByRole('button', { name: /^Place order/ }).click();
    await expect(row(large)).toHaveCount(0); // not offered any more, so its reason stands where one types a code
    const typed = page.getByLabel('Discount code');
    await expect(typed).toBeFocused();
    await expect(typed).toBeInViewport({ ratio: 1 });
    await expect(typed).toHaveAccessibleDescription(/We don’t know this code/);
    expect(await db.order.count({ where: { contactEmail: lina.email, status: 'NEW' } })).toBe(0);
  } finally {
    const mine = { code: { endsWith: lina.id.slice(-8).toUpperCase() } };
    await db.order.deleteMany({ where: { code: mine } });
    await db.discountCode.deleteMany({ where: mine });
  }
});

test('the details: one line each, and changed they stand everywhere', async ({ page, isMobile }) => {
  const lina = await signedIn(page);
  await page.goto('/en/account');
  await button(page, 'Change your details').click();
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
  await page.getByLabel('Name', { exact: true }).fill('Layla Haddad');
  await page.getByLabel('Mobile', { exact: true }).fill('12');
  await button(page, 'Save').click();
  await expect(page.getByLabel('Mobile', { exact: true })).toBeFocused();
  await expect(page.getByLabel('Mobile', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Mobile', { exact: true }).fill('055 765 4321');
  await button(page, 'Save').click();
  await expect(button(page, 'Change your details')).toBeFocused();
  await expect(main(page)).toContainText('+971 55 765 4321');
  await expect(main(page).getByRole('status').getByText('Saved.')).toBeVisible();
  if (isMobile) await page.locator('.menu-button').click();
  await expect(page.locator(isMobile ? '.menu' : 'header').getByRole('link', { name: 'Layla' })).toBeVisible();
  expect(await db.customer.findUnique({ where: { id: lina.id } })).toMatchObject({ phone: '+971557654321' });
});

test('signed out meanwhile: it never says "deleted" when nothing was deleted', async ({ page }) => {
  const { userId } = await signedIn(page);
  await page.goto('/en/account');
  await button(page, 'Delete my account').click();
  await page.context().clearCookies({ name: 'better-auth.session_token' }); // in another tab
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Delete/ })
    .click();
  await expect(main(page).getByRole('alert')).toContainText('You are signed out');
  await expect(page.getByText('Your account is deleted')).toHaveCount(0);
  expect(await db.user.count({ where: { id: userId ?? '' } })).toBe(1);
});

test('signed out: nothing of the account is left on this browser', async ({ page, baseURL }) => {
  const { token } = await arrived(await signedIn(page), { items: { create: [await box()] } });
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.context().addCookies([{ name: 'orders', value: token, url: baseURL }]); // it began as a guest's
  await page.evaluate(() => sessionStorage.setItem('order key', '{"key":"x","order":"Lina"}'));
  await page.goto('/en/checkout');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Lina Haddad');
  await page.goto('/en/account');
  await button(page, 'Sign out').click();
  await expect(page).toHaveURL('/en');
  await expect(page.locator('body')).not.toContainText('Lina');
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))).not.toContain('Lina');
  await page.reload();
  await expect(page.locator('body')).not.toContainText('Lina');
  await page.goto('/en/orders');
  await expect(main(page)).toContainText('No orders on this device yet.');
  await page.goto('/en/checkout');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('');
  await page.goto('/en/account');
  await expect(page).toHaveURL('/en/sign-in?next=/account');
});

test('deleted only after a question, and the order stays for the books', async ({ page, baseURL, browserName }) => {
  const lina = await signedIn(page);
  const order = await arrived(lina, { items: { create: [await box()] } });
  await page.context().addCookies([{ name: 'orders', value: order.token, url: baseURL ?? '' }]); // placed as a guest
  await page.goto('/en/account');
  await button(page, 'Delete my account').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Keep my account' }).click();
  await expect(dialog).toHaveCount(0);
  // In Safari a tap gives no focus, so there is none to give back
  if (browserName !== 'webkit') await expect(button(page, 'Delete my account')).toBeFocused();
  await button(page, 'Delete my account').click();
  await dialog.getByRole('button', { name: 'Delete my account' }).click();
  await expect(dialog).toContainText('Your account is deleted');
  const kept = async () => (await page.context().cookies()).map(({ name }) => name);
  await expect.poll(kept).not.toContain('orders');
  expect((await kept()).filter((name) => name.includes('session'))).toEqual([]);
  await expect(dialog).toContainText('Your account is deleted'); // and it still stands there
  await dialog.getByRole('button', { name: 'See all chocolates' }).click();
  await expect(page).toHaveURL('/en/shop');
  await page.goto('/en');
  await expect(page.locator('.shelf .btn')).toBeVisible();
  await expect(page.locator('.mine')).toHaveCount(0);
  expect(await db.user.count({ where: { email: lina.email } })).toBe(0);
  expect(await db.customer.findUnique({ where: { id: lina.id } })).toMatchObject({ userId: null, phone: null });
  expect(await db.order.count({ where: { id: order.id } })).toBe(1);
  await page.goto('/en/account');
  await expect(page).toHaveURL('/en/sign-in?next=/account');
});

test('a guest can keep the order, and comes back to it', async ({ page }) => {
  const lina = await signedIn(page);
  const { token } = await arrived(lina, { items: { create: [await box()] } });
  const save = page.getByRole('heading', { name: 'Save this order to your account' });
  await page.goto(`/en/orders/${token}`);
  await expect(page.getByRole('heading', { name: 'Your order' })).toBeVisible();
  await expect(save).toHaveCount(0); // it is there already
  await page.context().clearCookies({ name: 'better-auth.session_token' });
  await page.goto(`/en/orders/${token}`, { waitUntil: 'networkidle' });
  await expect(save).toBeVisible();
  await button(page, 'Continue as Omar (sample)').click();
  await expect(page).toHaveURL(`/en/orders/${token}`);
  await expect(save).toHaveCount(0);
});
