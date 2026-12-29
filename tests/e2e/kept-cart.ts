import { expect, type Locator, type Page } from '@playwright/test';
import type { CartLine } from '../../src/lib/types';
import { db } from './database';

/** Puts these lines into the cart of this browser, as if they were left from an earlier visit. */
export async function kept(page: Page, wanted: ({ slug: string } & Partial<CartLine>)[]) {
  const items = await db.product.findMany({ where: { slug: { in: wanted.map(({ slug }) => slug) } } });
  const cart = wanted.map(({ slug, ...more }, n) => {
    const productId = items.find((item) => item.slug === slug)?.id;
    return { id: `line-${n}`, productId, quantity: 1, extras: [], ...more };
  });
  await page.goto('/en/about');
  await page.evaluate(
    (lines) => localStorage.setItem('cart', JSON.stringify({ v: 1, at: Date.now(), lines })),
    cart as CartLine[],
  );
}

/** Presses the cell or row of an answer, like a finger does: the control itself may be hidden in it. */
export async function choose(radio: Locator) {
  await radio.locator('..').click();
  await expect(radio).toBeChecked();
}
