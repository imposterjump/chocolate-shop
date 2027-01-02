'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/link-button';
import { useRouter } from '@/i18n/navigation';
import { addLine } from '@/lib/cart';
import { answerOf, type ErrorCode } from '@/lib/result';
import { remember } from '@/lib/session';
import type { CartLine } from '@/lib/types';
import { repeatOrder } from '@/server/actions/order';
import { changeCart, readCart } from './cart/use-cart';

type Props = {
  /** The secret of the order: whoever has it sees all of it anyway */
  token: string;
  /** As the one thing to do on a stage */
  isMain?: boolean;
  /** What it is called there */
  children: ReactNode;
};

/** An earlier order again: what is still there joins the cart, and the cart names what is not (FR-HOM-08, FR-ACC-02). */
export function Again({ token, isMain, children }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const [isFull, setIsFull] = useState(false);
  const [gone, setGone] = useState('');
  const place = useRef<HTMLDivElement>(null);
  const repeat = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setError(undefined);
    setIsFull(false);
    const answer = await answerOf(repeatOrder({ token }));
    if (!answer.ok) {
      setIsBusy(false);
      return setError(answer.error.code);
    }
    const { lines, last, gone } = answer.data;
    if (lines.length === 0) {
      setIsBusy(false);
      setGone(gone);
      return place.current?.focus({ preventScroll: true }); // the button goes
    }
    const all = lines.reduce((cart: CartLine[] | null, line) => cart && addLine(cart, line), readCart().lines);
    if (!all) {
      setIsBusy(false);
      return setIsFull(true);
    }
    changeCart({ lines: all, last });
    if (gone) remember('left out', gone);
    router.push('/cart'); // busy until this page is gone
  };
  return (
    <div ref={place} tabIndex={-1} className={isMain ? 'grid gap-4' : 'again'}>
      {!gone &&
        (isMain ? (
          <Button busy={isBusy} onClick={repeat}>
            {children}
          </Button>
        ) : (
          <TextLink onClick={repeat} busy={isBusy}>
            {children}
          </TextLink>
        ))}
      {(isMain || gone) && (
        <span className={isMain ? 'text-center' : undefined}>
          <TextLink href="/shop">{t('common.do.seeAll')}</TextLink>
        </span>
      )}
      <p role="status" className="font-medium empty:hidden">
        {error && t(`errors.${error}`)}
        {isFull && t('item.full')}
        {gone && t('cart.leftOut', { names: gone })}
      </p>
    </div>
  );
}
