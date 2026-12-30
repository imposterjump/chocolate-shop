'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { countItems } from '@/lib/cart';
import { useCart } from './use-cart';

/** A bag with the number of items in it. Wide screens have room for the word as well. */
export function CartLink() {
  const t = useTranslations('common.nav');
  const count = countItems(useCart()?.lines ?? []);
  return (
    <Link href="/cart" className="icon-link grid-flow-col gap-2.5 md:mx-0 md:justify-end">
      <span className="sr-only">{t('cartCount', { count })}</span>
      <span aria-hidden className="nav-link max-md:hidden">
        {t('cart')}
      </span>
      <b aria-hidden className="bag">
        {count > 0 && count}
      </b>
    </Link>
  );
}
