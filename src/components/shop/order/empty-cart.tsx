'use client';

import { useEffect } from 'react';
import { linesLeft } from '@/lib/cart';
import { dropDraft } from '@/lib/checkout';
import { changeCart, readCart } from '../cart/use-cart';

/**
 * What was in the cart is this order now, so the cart is empty again, but for what was added since. An older order leaves
 * it alone (ARCHITECTURE 7.4).
 */
export function EmptyCart({ token }: { token: string }) {
  useEffect(() => {
    const cart = readCart();
    if (cart.ordered !== token) return;
    const lines = linesLeft(cart);
    changeCart({ lines, last: lines.length > 0 ? cart.last : undefined, ordered: undefined, taken: undefined });
    dropDraft();
  }, [token]);
  return null;
}
