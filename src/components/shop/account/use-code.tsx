'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/components/shop/cart/use-cart';
import { TextLink } from '@/components/ui/link-button';
import { keepCode } from '@/lib/checkout';

/** Puts a code into the checkout, where it is checked against what is in the cart. */
export function UseCode({ code }: { code: string }) {
  const t = useTranslations('account.codes');
  const [isThere, setIsThere] = useState(false);
  const ready = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (isThere) ready.current?.focus({ preventScroll: true }); // the button is gone
  }, [isThere]);
  const isEmpty = useCart()?.lines.length === 0;
  const use = () => {
    keepCode(code);
    setIsThere(true);
  };
  return (
    <>
      {!isThere && <TextLink onClick={use}>{t('use')}</TextLink>}
      <span ref={ready} role="status" tabIndex={-1} className="empty:hidden">
        {isThere &&
          (isEmpty ? (
            <TextLink href="/shop">{t('waiting')}</TextLink>
          ) : (
            <TextLink href="/checkout">{t('using')}</TextLink>
          ))}
      </span>
    </>
  );
}
