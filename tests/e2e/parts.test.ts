import { expect, test } from '@playwright/test';

// The parts of components/ui on the page /style. English texts, so that the test reads like the page.
test.beforeEach(({ page }) => page.goto('/en/style'));

test('a busy button keeps its width and its focus, and ignores presses', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Add to cart' }).first();
  const width = (await button.boundingBox())?.width;
  await button.click();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await expect(button).toBeFocused();
  await button.press('Enter');
  await button.click();
  await expect(page.getByRole('status').first()).toHaveText('1');
  expect((await button.boundingBox())?.width).toBe(width);
});

test('the keyboard can be seen on the main button', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Add to cart' }).first();
  const ink = await page.locator('body').evaluate((body) => getComputedStyle(body).color);
  await button.focus();
  await expect(button).toHaveCSS('outline-style', 'solid');
  await expect(button).toHaveCSS('outline-color', ink);
});

test('high contrast mode leaves buttons and links their shape', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  for (const button of await page.getByRole('button', { name: 'Add to cart', exact: true }).all()) {
    const isLink = (await button.getAttribute('class')) === 'text-link';
    if (isLink) await expect(button).toHaveCSS('text-decoration-line', 'underline');
    else await expect(button).toHaveCSS('border-top', /^1px solid/);
  }
});

test('a long label in Arabic makes the button higher and stays whole', async ({ page }) => {
  await page.goto('/ar/style');
  const button = page.getByRole('button', { name: /^أضف علبة المساء/ });
  const [height, needed] = await button.evaluate((element) => [element.clientHeight, element.scrollHeight]);
  expect(height).toBeGreaterThan(60);
  expect(needed).toBeLessThanOrEqual(height ?? 0);
});

test('prices are heard in words', async ({ page }) => {
  await expect(page.locator('p', { hasText: 'from' }).first()).toHaveText('from AED 54 was AED 60');
  await expect(page.getByText('AED 1,234.50', { exact: true })).toBeVisible();
  await expect(page.getByText('Free', { exact: true })).toBeVisible();
});

test('a photo offers only sizes that exist, and one that does not arrive leaves its ground', async ({ page }) => {
  await expect(page.getByAltText('small', { exact: true })).toHaveAttribute('srcset', /^\S+ 480w$/);
  await expect(page.getByAltText('cut-out')).toBeVisible();
  const missing = page.locator('img[alt="missing"]');
  await expect(missing).toHaveCount(1);
  await expect(missing).toBeHidden();
});
