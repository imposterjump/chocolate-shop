import { expect, test } from '@playwright/test';

// The settings of the samples: three emirates, 30 dirhams, free from 4 boxes, 24 hours, four times from 10 am to 10 pm

test('"About us" says where, how long ahead, what it costs and when, as the owner has set it', async ({ page }) => {
  await page.goto('/en/about');
  await expect(page).toHaveTitle('About us · LAYL');
  await expect(page.locator('dl')).toMatchAriaSnapshot(`
    - term: We deliver to
    - definition: Dubai, Sharjah and Ajman
    - term: Order ahead
    - definition: at least 24 hours
    - term: Fee
    - definition: AED 30
    - term: Free delivery
    - definition: with 4 boxes or more
    - term: Times
    - definition: 10 am to 10 pm, every day
  `);
  const phone = page.getByRole('main').getByRole('link', { name: '+971 4 000 0000' });
  await expect(phone).toHaveAttribute('href', 'tel:+97140000000');
});

test('who picks it up finds every branch, and reads that it costs no fee', async ({ page }) => {
  await page.goto('/ar/about');
  await expect(page.getByText('الاستلام من الفرع بلا رسوم. نحتاج إلى 24 ساعة على الأقل')).toBeVisible();
  await expect(page.getByRole('link', { name: 'فتح الخريطة' })).toHaveCount(3);
  const map = page.getByRole('link', { name: 'فتح الخريطة القوز' });
  await expect(map).toHaveAttribute(
    'href',
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('شارع 12، القوز، دبي')}`,
  );
  await expect(map).toHaveAttribute('rel', 'noreferrer');
});

test('every page of the footer opens, and unchecked texts say that they are a draft', async ({ page }) => {
  await page.goto('/en/about');
  for (const [name, title] of [
    ['Refunds', 'Refunds · LAYL'],
    ['Privacy', 'Privacy · LAYL'],
    ['Terms', 'Terms · LAYL'],
  ] as const) {
    await page.getByRole('contentinfo').getByRole('link', { name }).click();
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1, name })).toBeFocused();
    await expect(page.getByText(/^Draft\./)).toBeVisible();
  }
});

test('"About us" is one press away on every device', async ({ page }) => {
  await page.goto('/en');
  const isPhone = (page.viewportSize()?.width ?? 0) < 901;
  if (isPhone) await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Navigation' })
    .or(page.getByRole('dialog'))
    .getByRole('link', { name: 'About us' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'About us' })).toBeFocused();
});
