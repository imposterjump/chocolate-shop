import { expect, type Page, test } from '@playwright/test';
import type { Order } from '../../src/generated/prisma/client';
import { db, waitingOrder } from './database';

// "Find my order", and the order that runs on the landing page. Every test has an order of its own

const mine: string[] = [];
test.afterAll(async () => {
  const where = { contactEmail: { in: mine } };
  await db.order.deleteMany({ where });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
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
  mine.push(order.contactEmail);
  return order;
}
const day = 24 * 3_600_000;
const tomorrow = () => new Date(Date.now() + day);
const slab = (page: Page) => page.locator('.stage .slab');

/** The landing page in the browser that has placed this order. */
async function home(page: Page, baseURL: string | undefined, token: string) {
  await page.context().addCookies([{ name: 'last_order', value: token, url: baseURL ?? '', httpOnly: true }]);
  await page.goto('/en');
}

test('found from the menu or the footer, with Arabic digits too, and a wrong pair is told nothing', async ({
  page,
}) => {
  const { number, contactEmail, token } = await given();
  await page.goto('/en/about', { waitUntil: 'networkidle' });
  await page.getByRole('contentinfo').getByRole('link', { name: 'Find my order' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find my order');
  const find = page.getByRole('main').getByRole('button', { name: 'Find my order' });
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
});

test('an unknown link and an unknown page lead there', async ({ page }) => {
  await page.goto('/en/orders/nobody');
  await expect(page.getByRole('main').getByRole('link', { name: 'Find my order' })).toHaveAttribute(
    'href',
    '/en/track',
  );
  await page.goto('/ar/nothing');
  await expect(page.getByRole('main').getByRole('link', { name: 'أين طلبي؟' })).toHaveAttribute('href', '/ar/track');
});

test('an order for tomorrow stands on the landing page, and the boxes take turns behind it', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit' && process.platform === 'win32',
    'WebKit for Windows shows no AVIF, so nothing turns',
  );
  const { number, token } = await given({
    dueFrom: tomorrow(),
    dueUntil: new Date(Date.now() + day + 3_600_000),
    events: { create: { type: 'STATUS', toStatus: 'NEW', by: 'CUSTOMER' } }, // just placed
  });
  await home(page, baseURL, token);
  await expect(slab(page)).toContainText(`Order ${number}`);
  await expect(slab(page).getByRole('heading', { level: 2 })).toHaveText('We have your order');
  await expect(slab(page).getByText(/^It arrives tomorrow between .+ and .+\.$/)).toBeVisible(); // no thanks again
  await expect(page.locator('.say, .shelf')).toHaveCount(0);
  await expect(page.locator('.stage .turns')).toHaveAttribute('inert'); // the clock is there for nobody
  const piece = page.locator('[data-turn]:not([hidden])');
  await expect(piece).toHaveAttribute('data-turn', 'the-evening-box');
  await page.evaluate(() => {
    for (const one of document.getAnimations()) one.updatePlaybackRate(10);
  });
  await expect(piece).toHaveAttribute('data-turn', 'the-rose-box');
  await slab(page).getByRole('link', { name: 'See order' }).click();
  await expect(page).toHaveURL(`/en/orders/${token}`);
});

const LATER: [string, () => Data | null][] = [
  [
    'due in three days',
    () => ({ dueFrom: new Date(Date.now() + 3 * day), dueUntil: new Date(Date.now() + 3 * day + 1) }),
  ],
  ['delivered', () => ({ status: 'DELIVERED', dueFrom: tomorrow(), dueUntil: tomorrow() })],
  ['deleted since', () => null],
];
for (const [name, data] of LATER) {
  test(`not on the landing page: ${name}`, async ({ page, baseURL }) => {
    const more = data();
    const order: Pick<Order, 'token'> = more ? await given(more) : { token: 'nobody' };
    await home(page, baseURL, order.token);
    await expect(page.locator('.shelf')).toBeVisible();
    await expect(slab(page)).toHaveCount(1);
  });
}
