import { expect, type Page } from '@playwright/test';

/** A phone that has lost its network without noticing it: the next save arrives, and the browser waits for its answer for ever. */
export async function goSilent(page: Page) {
  await page.clock.install();
  let isOver = false;
  await page.route('**/admin/**', async (route) => {
    if (isOver || route.request().method() !== 'POST') return route.continue();
    isOver = true;
    await route.fetch();
  });
}

/** It arrives, and nobody hears of it. Nobody waits longer than this, and then the page says so, although it still hangs. */
export async function waitInVain(page: Page, isThere: () => Promise<unknown>) {
  await expect.poll(isThere).toBeTruthy();
  await expect(page.locator('.bar .btn[aria-busy]')).toBeVisible();
  await page.clock.fastForward(16_000);
  await expect(page.locator('.bar').getByRole('alert')).toContainText('No clear answer came.');
}
