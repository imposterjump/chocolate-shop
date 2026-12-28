import { expect, test } from '@playwright/test';

test('the first visit follows the language of the browser', async ({ page, locale }) => {
  await page.goto('/');
  const arabic = locale?.startsWith('ar');
  await expect(page).toHaveURL(arabic ? /\/ar$/ : /\/en$/);
  await expect(page.locator('html')).toHaveAttribute('dir', arabic ? 'rtl' : 'ltr');
});

test('an unknown address shows our own page', async ({ page }) => {
  const response = await page.goto('/ar/nothing/here');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading')).toHaveText('هذه الصفحة غير موجودة');
});
