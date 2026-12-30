import type { Locator, Page } from '@playwright/test';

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

/** A weak signal: the answer to a save is there well before the page that comes with it. Only in Edge. Can be changed. */
export async function weakSignal(page: Page, bytesPerSecond = 50_000) {
  const line = await page.context().newCDPSession(page);
  const change = (speed: number) =>
    line.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 300,
      downloadThroughput: speed,
      uploadThroughput: 50_000,
    });
  await change(bytesPerSecond);
  return change;
}

/** Notes what stands in a field whenever somebody could type into it, in every picture the screen shows. */
export async function watch(field: Locator) {
  await field.evaluate((input: HTMLInputElement) => {
    const seen = new Set<string>();
    const look = () => {
      if (!input.readOnly && !input.closest('[inert]')) seen.add(input.value);
      input.dataset.seen = [...seen].join(' ');
      requestAnimationFrame(look);
    };
    look();
  });
  return () => field.evaluate((input: HTMLInputElement) => input.dataset.seen?.split(' '));
}
