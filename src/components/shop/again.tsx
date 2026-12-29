'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/link-button';
import { useRouter } from '@/i18n/navigation';
import { addLine } from '@/lib/cart';
import { answerOf, type ErrorCode } from '@/lib/result';
import { remember } from '@/lib/session';
import type { CartLine } from '@/lib/types';
import { repeatLast, repeatOrder } from '@/server/actions/order';
import { changeCart, readCart } from './cart/use-cart';

type Props = {
  /** An order of the account. Without it: the last one of this browser */
  id?: string;
  /** As the one thing to do on a stage */
  isMain?: boolean;
};

/** "Order it again": what is still there joins the cart, and the cart names what is not (FR-HOM-08, FR-ACC-02). */
export function Again({ id, isMain }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const [isFull, setIsFull] = useState(false);
  const [gone, setGone] = useState('');
  const repeat = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setError(undefined);
    setIsFull(false);
    const answer = await answerOf(id ? repeatOrder({ id }) : repeatLast({}));
    if (!answer.ok) {
      setIsBusy(false);
      return setError(answer.error.code);
    }
    const { lines, last, gone } = answer.data;
    if (lines.length === 0) {
      setIsBusy(false);
      return setGone(gone);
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
  const label = t('home.back.again');
  return (
    <div className={isMain ? 'grid gap-4' : 'again'}>
      {!gone &&
        (isMain ? (
          <Button busy={isBusy} onClick={repeat}>
            {label}
          </Button>
        ) : (
          <TextLink onClick={repeat}>{label}</TextLink>
        ))}
      {(isMain || gone) && (
        <span className={isMain ? 'text-center' : undefined}>
          <TextLink href="/#all">{t('common.do.seeAll')}</TextLink>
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
