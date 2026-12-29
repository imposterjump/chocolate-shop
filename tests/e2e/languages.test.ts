import { expect, test } from '@playwright/test';

test('the first visit follows the language of the browser', async ({ page, locale }) => {
  await page.goto('/');
  const arabic = locale?.startsWith('ar');
  await expect(page).toHaveURL(arabic ? /\/ar$/ : /\/en$/);
  await expect(page.locator('html')).toHaveAttribute('dir', arabic ? 'rtl' : 'ltr');
});
