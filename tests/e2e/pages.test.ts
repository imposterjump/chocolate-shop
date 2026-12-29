import { expect, test } from '@playwright/test';

// What happens between two pages, and when a page cannot be shown

test('after a page change the focus stands on the title, with the Back button the browser decides', async ({
  page,
}) => {
  await page.goto('/en/style');
  await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused();
  await page.getByRole('link', { name: 'Stage' }).click();
  await expect(page).toHaveURL(/\/en\/style\/stage$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/style$/);
  await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused();
});

test('the pressed piece travels to its stage, but not when the movement is stopped', async ({ page }) => {
  await page.goto('/en/style');
  const travels = async () => {
    await page.evaluate(() => {
      const moved = new Set<string | null>();
      Object.assign(window, { moved });
      const look = () => {
        for (const { effect } of document.getAnimations()) moved.add((effect as KeyframeEffect).pseudoElement);
        requestAnimationFrame(look);
      };
      look();
    });
    await page.getByRole('link', { name: 'Stage' }).click();
    await expect(page).toHaveURL(/\/en\/style\/stage$/);
    await page.waitForTimeout(500);
    const moved = await page.evaluate(() => [...(window as unknown as { moved: Set<string | null> }).moved]);
    return moved.includes('::view-transition-group(piece-sample)');
  };
  expect(await travels()).toBe(true);
  await page.evaluate(() => localStorage.setItem('movement', 'off'));
  await page.goto('/en/style');
  expect(await travels()).toBe(false);
});

test('an unknown address keeps the frame of the shop and leads to the chocolates', async ({ page }) => {
  expect((await page.goto('/no-such-page'))?.status()).toBe(404);
  await expect(page).toHaveURL(/\/(en|ar)\/no-such-page$/); // the language comes first
  expect((await page.goto('/ar/no.page'))?.status()).toBe(404); // looks like a file
  await expect(page.getByRole('heading', { level: 1, name: 'هذه الصفحة غير موجودة' })).toBeVisible();
  expect((await page.goto('/en/no-such-page'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'This page does not exist' })).toBeVisible();
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await page.getByRole('link', { name: 'See all chocolates' }).click();
  await expect(page).toHaveURL(/\/en#all$/);
});

// The server sends an empty page then, the browser builds it and no script of it runs
test('the choice of the device "reduce motion" counts after an unknown address too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/no-such-page');
  await expect(page).toHaveTitle('This page does not exist · LAYL');
  await page.getByRole('link', { name: 'See all chocolates' }).click();
  await expect(page).toHaveURL(/\/en#all$/);
  await expect(page.locator('html')).toHaveClass(/still/);
});

test('a page that breaks says so in plain words, with a reference for the log', async ({ page }) => {
  const answer = await page.goto('/en/style?crash=1');
  expect(answer?.status()).toBe(500);
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('Something went wrong on our side');
  await expect(title).toBeFocused();
  await expect(page.getByText(/^Reference \d+$/)).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Asked for'); // the message of the error itself stays on the server
  const again = page.getByRole('button', { name: 'Try again' });
  await page.route(/crash=1/, async (route) => {
    await page.waitForTimeout(500);
    await route.continue();
  });
  await again.click();
  await expect(again).toHaveAttribute('aria-busy', 'true');
  await expect(again).not.toHaveAttribute('aria-busy');
  await expect(title).toBeFocused(); // the button was a new one
});

test('one line says that there is no connection, but not for a blink', async ({ page, context }) => {
  await page.goto('/en');
  await page.waitForLoadState('networkidle');
  const line = page.getByText('You are offline.');
  await context.setOffline(true);
  await page.waitForTimeout(400);
  expect(await line.count()).toBe(0);
  await context.setOffline(false);
  await page.waitForTimeout(1200);
  expect(await line.count()).toBe(0);
  await context.setOffline(true);
  await expect(line).toBeVisible();
  // Large text on the narrowest phone: still one line, and the header stands below it
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%'));
  const box = await line.boundingBox();
  const header = await page.getByRole('banner').getByRole('link').first().boundingBox();
  expect(box?.height).toBeLessThan(50);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(header?.y ?? 0);
  await context.setOffline(false);
  await expect(line).toBeHidden();
});
