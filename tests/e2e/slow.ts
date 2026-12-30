import type { Page } from '@playwright/test';

/** Opens a page whose scripts are still on their way, as on a slow phone. The answer lets them arrive. */
export async function openSlowly(page: Page, address: string) {
  let arrive = () => {};
  const arrived = new Promise<void>((done) => {
    arrive = done;
  });
  await page.route(/\.js(\?|$)/, async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto(address, { waitUntil: 'commit' });
  return async () => {
    arrive();
    await page.waitForLoadState('networkidle');
  };
}
