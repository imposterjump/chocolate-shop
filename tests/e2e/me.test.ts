import { expect, type Page, test } from '@playwright/test';
import { goTo, stateOf } from './team';

// "You and this device", and how one comes to the parts of the settings (FR-ADM-02, 06)

const ME = '/en/admin/settings/me';
const main = (page: Page) => page.getByRole('main');
const parts = (page: Page) => main(page).getByRole('navigation', { name: 'Settings' }).getByRole('link');

test.describe('staff', () => {
  test.use({ storageState: stateOf('staff') });

  test('come from "Settings" straight to what is theirs, and there is nothing to choose from', async ({ page }) => {
    await page.goto('/en/admin/stock');
    await goTo(page, 'Settings');
    await expect(page).toHaveURL(ME);
    await expect(page).toHaveTitle(/^You and this device/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
    await expect(main(page)).toContainText(/staff.?, staff/); // the name, and what one may do
    await expect(parts(page)).toHaveCount(0);
  });

  test('on the home screen of a phone it opens the admin, not the shop', async ({ page, request }) => {
    const opens = async (path: string) => {
      await page.goto(path);
      const file = (await page.locator('link[rel=manifest]').getAttribute('href')) ?? '';
      return (await (await request.get(file)).json()).start_url;
    };
    expect(await opens(ME)).toBe('/admin');
    expect(await opens('/en')).toBe('/');
    await page.context().clearCookies(); // there nobody is signed in at first
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/(en|ar)\/admin\/login/);
    await expect(page.locator('input[type=password]')).toBeVisible();
  });

  test('dark mode stays after a reload, and the switch says so', async ({ page }) => {
    await page.goto(ME);
    const dark = main(page).getByLabel('Dark mode');
    await dark.check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(dark).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await dark.uncheck();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('the other language shows the same page, and the shop is one tap away', async ({ page }) => {
    await page.goto(ME);
    await main(page).getByRole('link', { name: 'عربي' }).click();
    await expect(page).toHaveURL('/ar/admin/settings/me');
    await expect(page).toHaveTitle(/^أنت وهذا الجهاز/);
    await main(page).getByRole('link', { name: 'فتح المتجر' }).click();
    await expect(page).toHaveURL('/ar');
  });
});

test.describe('the owner', () => {
  test.use({ storageState: stateOf('owner') });

  test('goes from part to part, sees which one is open, and is asked when something is not saved', async ({ page }) => {
    await page.goto('/en/admin/settings');
    await expect(parts(page)).toHaveText(['The shop', 'Team', 'You and this device']);
    const current = main(page).locator('.tabs [aria-current=page]');
    await expect(current).toHaveText('The shop');
    for (const name of ['Team', 'You and this device', 'The shop']) {
      await parts(page).filter({ hasText: name }).click();
      await expect(current).toHaveText(name);
    }
    await page.locator('[name=deliveryFeeFils]').fill('47.25');
    await parts(page).filter({ hasText: 'Team' }).click();
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible();
  });
});
