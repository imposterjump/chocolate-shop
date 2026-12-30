import { expect, test } from '@playwright/test';
import { stateOf } from './team';

// Who may open which page of the admin: every address of the map in PAGES. Where nothing is, such as the order with the
// number 1, the team hears that, and a stranger the same as everywhere else
const FOR_THE_OWNER = [
  '/items',
  '/items/new',
  '/items/1',
  '/clients',
  '/clients/1',
  '/codes',
  '/codes/new',
  '/codes/1',
  '/settings',
  '/settings/team',
];
const FOR_THE_TEAM = ['/stock', '/orders', '/orders/1', '/orders/prepare', '/settings/me'];
const isThere = (address: string) => !address.endsWith('/1');

test.beforeEach(({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 901, 'The same on every device');
});

for (const role of ['nobody', 'customer'] as const) {
  test.describe(role, () => {
    if (role === 'customer') test.use({ storageState: stateOf('customer') });

    test('is sent to the sign-in', async ({ page }) => {
      for (const address of ['', '/no-such-page', ...FOR_THE_OWNER, ...FOR_THE_TEAM]) {
        await page.goto(`/en/admin${address}`);
        await expect(page, address).toHaveURL('/en/admin/login');
        await expect(page.locator('.admin')).toHaveCount(0);
      }
      const words = page.getByText('This account has no access.');
      await expect(words).toHaveCount(role === 'customer' ? 1 : 0);
    });
  });
}

test.describe('staff', () => {
  test.use({ storageState: stateOf('staff') });

  test('sees orders, stock and the own part of the settings, and nothing that belongs to the owner', async ({
    page,
  }) => {
    for (const address of [...FOR_THE_OWNER, ...FOR_THE_TEAM, '/no-such-page']) {
      const mayOpen = FOR_THE_TEAM.includes(address) && isThere(address);
      expect((await page.goto(`/en/admin${address}`))?.status(), address).toBe(mayOpen ? 200 : 404);
      await expect(page.locator('.admin')).toBeVisible(); // the way on
    }
    await page.goto('/en/admin');
    await expect(page).toHaveURL('/en/admin/orders');
  });
});

test.describe('owner', () => {
  test.use({ storageState: stateOf('owner') });

  test('may open everything', async ({ page }) => {
    for (const address of [...FOR_THE_OWNER, ...FOR_THE_TEAM]) {
      expect((await page.goto(`/en/admin${address}`))?.status(), address).toBe(isThere(address) ? 200 : 404);
    }
    expect((await page.goto('/en/admin'))?.status()).toBe(200);
    await expect(page).toHaveURL('/en/admin');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
    await page.goto('/ar/admin/no-such-page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('هذه الصفحة غير موجودة');
    await expect(page).toHaveTitle('هذه الصفحة غير موجودة');
  });
});
