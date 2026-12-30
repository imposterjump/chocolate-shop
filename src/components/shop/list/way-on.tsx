'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Total } from '@/components/shop/cart/total';
import { useCart } from '@/components/shop/cart/use-cart';
import { useQuote } from '@/components/shop/cart/use-quote';
import { Bar } from '@/components/ui/bar';
import { LinkButton } from '@/components/ui/link-button';
import { readDraft } from '@/lib/checkout';

/** On phones, as soon as something is in the cart: what it costs with the delivery, and the way to it (FR-LST-03). */
export function WayOn() {
  const t = useTranslations();
  const lines = useCart()?.lines ?? [];
  const [{ isPickup = false, code }] = useState(readDraft); // chosen at the checkout, before coming back
  const { quote, state } = useQuote({ lines, isPickup, code });
  if (lines.length === 0) return null;
  const { itemCount = 0, itemsUntilFree = 0 } = quote ?? {};
  const delivery = itemsUntilFree > 0 ? t('list.delivery', { count: itemCount + itemsUntilFree }) : t('cart.isFree');
  return (
    <Bar>
      <Total quote={quote} state={state} label={isPickup ? undefined : delivery} />
      <LinkButton href="/cart">{t('list.cart')}</LinkButton>
    </Bar>
  );
}
