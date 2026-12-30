import { expect, type Page } from '@playwright/test';

// What the tests of the boxes share. The four samples and their prices
const PRICES: Record<string, string> = {
  'The Evening Box': '165',
  'The Rose Box': '155',
  'The Garden Box': '155',
  'The Saffron Box': '175',
};

export const line = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Our boxes' }).getByRole('button', { name });

/** Name, piece, line, price and link belong together. */
export async function shows(page: Page, name: string, timeout?: number) {
  const slug = name.toLowerCase().replaceAll(' ', '-');
  await expect(page.locator('[data-turn]:not([hidden])')).toHaveAttribute('data-turn', slug, { timeout });
  await expect(page.locator('.word').getByRole('heading')).toHaveText([name]);
  await expect(line(page, name)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.shelf > p [dir=ltr]')).toHaveText(PRICES[name] ?? 'not a sample');
  await expect(page.getByRole('link', { name: 'See it' })).toHaveAttribute('href', `/en/shop/${slug}`);
}

/** Writes down from now on what the stage shows: which box, whether it sinks, rises or stands, and where the link leads. */
export async function watch(page: Page) {
  const seen = await page.evaluateHandle(() => {
    const seen: { what: string; at: number }[] = [];
    const look = () => {
      const { className, dataset } = document.querySelector('[data-turn]:not([hidden])') as HTMLElement;
      const link = document.querySelector('.shelf .btn')?.getAttribute('href');
      const what = `${dataset.turn} ${className || 'stands'}, link ${link}`;
      if (what !== seen.at(-1)?.what) seen.push({ what, at: performance.now() });
      requestAnimationFrame(look);
    };
    look();
    return seen;
  });
  // One picture later: what has just happened is written down with the next one
  return () =>
    seen.evaluate((all) => new Promise<typeof all>((done) => requestAnimationFrame(() => setTimeout(done, 0, all))));
}

/** No turn is running and the clock is on, though it may be waiting. */
export const stands = (page: Page) => expect(page.locator('.turns [data-clock=runs]')).toHaveCount(1);

export const clock = (page: Page) =>
  page.locator('.turns [data-clock=runs] i').evaluate((i) => getComputedStyle(i, '::before').animationPlayState);

/** The photo of a box in all its sizes, for page.route. */
export async function photosOf(page: Page, slug: string) {
  const address = await page.locator(`[data-turn="${slug}"] img`).getAttribute('src');
  return `**${address?.replace(/\d+\.avif$/, '*')}`;
}
