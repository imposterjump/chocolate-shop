'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Total } from '@/components/shop/cart/total';
import { useCart } from '@/components/shop/cart/use-cart';
import { useQuote } from '@/components/shop/cart/use-quote';
import { useWay } from '@/components/shop/cart/use-way';
import { Bar } from '@/components/ui/bar';
import { LinkButton } from '@/components/ui/link-button';
import { readDraft } from '@/lib/checkout';

/** On phones, as soon as something is in the cart: what it costs, and the way to it (FR-LST-03). */
export function WayOn() {
  const t = useTranslations('list');
  const lines = useCart()?.lines ?? [];
  const [{ isPickup = false, code }] = useState(readDraft); // chosen at the checkout, before coming back
  const { quote, state } = useQuote({ lines, isPickup, code });
  const way = useWay(quote);
  if (lines.length === 0) return null;
  return (
    <Bar>
      <Total quote={quote} state={state} label={isPickup ? undefined : way} />
      <LinkButton href="/cart">{t('cart')}</LinkButton>
    </Bar>
  );
}
