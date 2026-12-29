'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LanguageLink } from '@/components/ui/language-link';
import { Link } from '@/i18n/navigation';
import { countItems } from '@/lib/cart';
import { useCart } from './use-cart';

/** Language and cart. A phone has room for one of them: on the first visit the language, as long as the cart is empty. */
export function CartLink({ isFirstVisit, children }: { isFirstVisit: boolean; children?: ReactNode }) {
  const t = useTranslations('common.nav');
  const count = countItems(useCart()?.lines ?? []);
  const hasLanguage = isFirstVisit && count === 0;
  return (
    <>
      <LanguageLink className={hasLanguage ? 'nav-link' : 'nav-link max-md:hidden'} />
      {children}
      <Link href="/cart" className={hasLanguage ? 'nav-link max-md:hidden' : 'nav-link'}>
        {count > 0 ? t('cartCount', { count }) : t('cart')}
      </Link>
    </>
  );
}
