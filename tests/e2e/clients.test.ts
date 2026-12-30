import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { arrived, forgetCustomers, signedIn } from './customer';
import { db, waitingOrder } from './database';
import { openSlowly } from './slow';
import { stateOf } from './team';

// The owner looks somebody up, and gives them a code

const [code, used] = [1, 2].map((n) => `T${n}${randomUUID().slice(0, 8).toUpperCase()}`) as [string, string];
const many: string[] = [];
test.afterAll(async () => {
  await forgetCustomers();
  await db.discountCode.deleteMany({ where: { code: { in: [code, used] } } });
  await db.customer.deleteMany({ where: { name: { in: many } } }); // only its own, others are still being searched for
});

test('found, opened, given a code, and it stands in their account at once, until it is taken back', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = `Lina ${randomUUID().slice(0, 8)}`;
  const order = await arrived(await signedIn(page, name));
  await db.discountCode.create({ data: { code, type: 'PERCENT', value: 10, assignedOnly: true } });

  const context = await browser.newContext({ baseURL, storageState: stateOf('owner') });
  const desk = await context.newPage();
  await desk.goto('/en/admin/clients');
  await expect(desk.locator('main')).toContainText('new in the last 30 days');
  await desk.getByRole('searchbox').fill(name);
  await desk.keyboard.press('Enter');
  await expect(desk).toHaveURL(/\?q=Lina/);
  await expect(desk.locator('tbody tr')).toHaveCount(1);
  await desk.getByRole('link', { name }).click();
  await expect(desk.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(desk.locator('main')).toContainText('Has an account');
  await expect(desk.getByRole('link', { name: `Order ${order.number}` })).toBeVisible();

  const give = desk.getByRole('button', { name: 'Give a code' });
  await give.click();
  await expect(desk.locator('main').getByRole('alert')).toHaveText('Choose a code first.');
  const start = await openSlowly(desk, desk.url()); // chosen before the page has started, it counts too
  await desk
    .getByLabel('Give a code')
    .selectOption({ label: `${code}: 10% off, once per client, chosen clients only` });
  await start();
  await give.click();
  await expect(desk.locator('main li').getByText(code)).toBeVisible();
  await expect(desk.locator('main').getByRole('alert')).toHaveCount(0);
  await expect(desk.locator('option', { hasText: code })).toHaveCount(0);

  await page.goto('/en/account');
  await expect(page.locator('main')).toContainText(code);

  const line = desk.locator('main li').filter({ hasText: code });
  await line.getByRole('button', { name: 'Take back' }).click();
  await expect(desk.getByRole('dialog')).toContainText('It disappears from their account.');
  await desk.getByRole('dialog').getByRole('button', { name: 'Take back' }).click();
  await expect(line).toHaveCount(0);
  await expect(desk.locator('.toast')).toContainText('was taken back');
  await expect(desk.getByRole('heading', { level: 1 })).toBeFocused(); // the pressed button is gone with its line
  await expect(desk.locator('option', { hasText: code })).toHaveCount(1);
  await context.close();
  await page.reload();
  await expect(page.locator('main')).not.toContainText(code);
});

test('a code stays with whoever orders with it, also while the team is about to take it back', async ({
  page,
  browser,
  baseURL,
}) => {
  const customer = await signedIn(page);
  const { id } = await arrived(customer);
  const holds = { customers: { create: { customerId: customer.id } } };
  const { id: discountCodeId } = await db.discountCode.create({
    data: { code: used, type: 'PERCENT', value: 10, ...holds },
  });
  const context = await browser.newContext({ baseURL, storageState: stateOf('owner') });
  const desk = await context.newPage();
  await desk.goto(`/en/admin/clients/${customer.id}`, { waitUntil: 'networkidle' });
  const line = desk.locator('main li').filter({ hasText: used });
  await line.getByRole('button', { name: 'Take back' }).click();
  await db.order.update({ where: { id }, data: { discountCodeId } });
  await desk.getByRole('dialog').getByRole('button', { name: 'Take back' }).click();
  await expect(desk.locator('.toast')).toContainText('They have ordered with this code meanwhile');
  await expect(line).toContainText('Used');
  await expect(line.getByRole('button')).toHaveCount(0);
  await context.close();
});

test('sorted by what they have spent, on a phone too, and a search says how many it has found', async ({
  browser,
  baseURL,
  viewport,
}) => {
  const word = randomUUID().slice(0, 8);
  const cash = { status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;
  const made = [];
  for (const [name, totalFils] of [
    ['Aya', 20_000],
    ['Bilal', 30_000],
    ['Celine', 10_000],
  ] as const) {
    made.push(await waitingOrder({ ...cash, contactName: `${name} ${word}`, totalFils }));
    await db.customer.update({ where: { id: made.at(-1)?.customerId }, data: { name: `${name} ${word}` } });
  }
  const context = await browser.newContext({ baseURL, viewport, storageState: stateOf('owner') });
  const page = await context.newPage();
  const names = page.locator('tbody td:first-child bdi');
  const inOrder = (...all: string[]) => expect(names).toHaveText(all.map((name) => `${name} ${word}`));
  await page.goto('/en/admin/clients', { waitUntil: 'networkidle' });
  await page.getByRole('searchbox', { name: 'Search' }).fill(word);
  await page.keyboard.press('Enter');
  await inOrder('Celine', 'Bilal', 'Aya');
  await expect(page.getByRole('status').filter({ hasText: word })).toHaveText(`3 clients for “\u2068${word}\u2069”`);
  await expect(page.locator('tbody tr').first()).toContainText(made[2]?.contactEmail ?? 'missing'); // beside the phone
  await expect(page.locator('tbody tr').first()).toContainText(/\+971 50 \d/);
  if ((viewport?.width ?? 0) < 700) {
    await page.getByLabel('Sort by').selectOption('Highest amount first');
    await inOrder('Bilal', 'Aya', 'Celine');
    await page.getByLabel('Sort by').selectOption('Lowest amount first');
  } else {
    await page.getByRole('columnheader', { name: 'Spent' }).getByRole('link').click();
    await inOrder('Bilal', 'Aya', 'Celine');
    await page.getByRole('columnheader', { name: 'Spent' }).getByRole('link').click();
  }
  await inOrder('Celine', 'Aya', 'Bilal');
  await page.getByRole('link', { name: 'Show all' }).click();
  await expect(page).toHaveURL('/en/admin/clients');
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await context.close();
  await db.order.deleteMany({ where: { id: { in: made.map(({ id }) => id) } } });
  await db.customer.deleteMany({ where: { id: { in: made.map(({ customerId }) => customerId) } } });
});

test('a search goes on after fifty, and its second page is still the search', async ({ browser, baseURL }) => {
  const word = randomUUID().slice(0, 8);
  many.push(`Many ${word}`);
  const createdAt = new Date('2026-01-01'); // not among the new ones of the other tests
  await db.customer.createMany({
    data: Array.from({ length: 51 }, (_, n) => ({
      email: `${n}-${word}@example.com`,
      name: `Many ${word}`,
      createdAt,
    })),
  });
  const context = await browser.newContext({ baseURL, storageState: stateOf('owner') });
  const page = await context.newPage();
  await page.goto(`/en/admin/clients?q=${word}&sort=-spent`, { waitUntil: 'networkidle' });
  await expect(page.locator('tbody tr')).toHaveCount(50);
  await page.getByRole('link', { name: 'Next page' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page).toHaveURL(`/en/admin/clients?q=${word}&sort=-spent&page=2`);
  await expect(page.getByRole('status').filter({ hasText: word })).toContainText('51 clients');
  await context.close();
});
