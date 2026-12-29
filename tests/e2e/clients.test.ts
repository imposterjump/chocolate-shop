import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { arrived, forgetCustomers, signedIn } from './customer';
import { db } from './database';
import { stateOf } from './team';

// The owner looks somebody up, and gives them a code

const code = `T${randomUUID().slice(0, 8).toUpperCase()}`;
test.afterAll(async () => {
  await forgetCustomers();
  await db.discountCode.deleteMany({ where: { code } });
});

test('found, opened, given a code, and it stands in their account at once', async ({ page, browser, baseURL }) => {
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
  await expect(give).toBeDisabled();
  await desk
    .getByLabel('Give a code')
    .selectOption({ label: `${code}: 10% off, once per client, chosen clients only` });
  await give.click();
  await expect(desk.locator('main li').getByText(code)).toBeVisible();
  await expect(desk.locator('option', { hasText: code })).toHaveCount(0);
  await context.close();

  await page.goto('/en/account');
  await expect(page.locator('main')).toContainText(code);
});
