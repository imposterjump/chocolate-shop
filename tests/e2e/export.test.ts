import { expect, test } from '@playwright/test';
import { stateOf } from './team';

// That the browser stores a file. What is in it: tests/integration/export.test.ts

test.describe('owner', () => {
  test.use({ storageState: stateOf('owner') });

  test('takes orders, clients and stock along, and the page stays where it is', async ({ page }) => {
    for (const name of ['orders', 'clients', 'stock']) {
      await page.goto(`/ar/admin/${name}`, { waitUntil: 'networkidle' });
      const file = page.waitForEvent('download');
      await page.getByRole('link', { name: 'تصدير الكل' }).click();
      expect((await file).suggestedFilename()).toMatch(new RegExp(`^${name}-\\d{4}-\\d\\d-\\d\\d\\.xlsx$`));
      expect(await (await file).failure()).toBeNull();
      await expect(page).toHaveURL(`/ar/admin/${name}`);
    }
  });

  test('what is not saved stays, and only whoever really leaves is asked', async ({ page }) => {
    await page.goto('/en/admin/stock', { waitUntil: 'networkidle' });
    const number = page.locator('.stock input').first();
    await number.fill('77');
    const file = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Export all' }).click();
    expect(await (await file).failure()).toBeNull();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(number).toHaveValue('77');
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible();
  });
});

test.describe('staff', () => {
  test.use({ storageState: stateOf('staff') });

  test('is not offered any', async ({ page }) => {
    for (const name of ['orders', 'stock']) {
      await page.goto(`/en/admin/${name}`);
      await expect(page.locator('.sheet-head')).toBeVisible();
      await expect(page.locator('a[href*="/api/export"]')).toHaveCount(0);
    }
  });
});
