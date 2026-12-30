import { expect, test } from '@playwright/test';
import { chocolate, db } from './database';
import { stateOf } from './team';

test.use({ storageState: stateOf('owner') });

const made: string[] = [];
test.afterEach(async () => {
  await db.product.deleteMany({ where: { id: { in: made.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

test('the list tells what matters about each chocolate, and shows no price where there is none', async ({ page }) => {
  const [hidden, empty] = [await chocolate({ stock: 37 }), await chocolate({ priceFils: 0 })];
  made.push(hidden.id, empty.id);
  await page.goto('/en/admin/items');
  const row = (name: string) => page.getByRole('row').filter({ hasText: name });
  await expect(row('The Rose Box')).toContainText('155');
  await expect(row('The Rose Box')).toContainText('Place 2');
  await expect(row(hidden.nameEn)).toContainText('not in the shop');
  await expect(row(hidden.nameEn)).toContainText('37');
  await expect(row(empty.nameEn)).not.toContainText('Free'); // that is what a price of 0 is called in the shop
});

test('a chocolate tells how often it was ordered', async ({ page }) => {
  await page.goto('/en/admin/items');
  await page.getByRole('link', { name: 'The Rose Box' }).click();
  await expect(page.getByText(/^[\d,]+ sold so far, in [\d,]+ orders?$/)).toBeVisible();
});

test('a removed chocolate comes back hidden', async ({ page }) => {
  const { id, nameEn } = await chocolate({ archivedAt: new Date() });
  made.push(id);
  await page.goto('/en/admin/items');
  await expect(page.getByRole('row').filter({ hasText: nameEn })).toHaveCount(0);
  await page.getByText('Show removed chocolates').click();
  await page.getByRole('listitem').filter({ hasText: nameEn }).getByRole('button', { name: 'Restore' }).click();
  await expect(page).toHaveURL(`/en/admin/items/${id}`);
  expect(await db.product.findUniqueOrThrow({ where: { id } })).toMatchObject({ archivedAt: null, isVisible: false });
});
