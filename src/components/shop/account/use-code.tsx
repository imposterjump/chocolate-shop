'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCart } from '@/components/shop/cart/use-cart';
import { TextLink } from '@/components/ui/link-button';
import { keepCode } from '@/lib/checkout';

/** Puts a code into the checkout, where it is checked against what is in the cart. */
export function UseCode({ code }: { code: string }) {
  const t = useTranslations('account.codes');
  const [isThere, setIsThere] = useState(false);
  const isEmpty = useCart()?.lines.length === 0;
  const use = () => {
    keepCode(code);
    setIsThere(true);
  };
  return (
    <>
      {!isThere && <TextLink onClick={use}>{t('use')}</TextLink>}
      <span role="status" className="empty:hidden">
        {isThere &&
          (isEmpty ? (
            <TextLink href="/#all">{t('waiting')}</TextLink>
          ) : (
            <TextLink href="/checkout">{t('using')}</TextLink>
          ))}
      </span>
    </>
  );
}
