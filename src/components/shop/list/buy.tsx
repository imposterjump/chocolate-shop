'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { changeCart, readCart, useCart } from '@/components/shop/cart/use-cart';
import { Note } from '@/components/ui/note';
import { Step } from '@/components/ui/quantity';
import { addLine, boxesOf, type Cart, removeLine, setQuantity } from '@/lib/cart';
import { newKey } from '@/lib/key';
import { MAX_QUANTITY } from '@/lib/limits';

type Props = {
  id: string;
  name: string;
  fils: number;
  /** How many one order can have */
  max: number;
  /** The row says already how many are left */
  isRare: boolean;
  /** What the stage of the cart shows of it */
  stage: NonNullable<Cart['last']>;
};

/** "Add", then how many boxes of it are in the cart. One with a name or a card counts, but only the cart takes it out. */
export function Buy({ id, name, fils, max, isRare, stage }: Props) {
  const t = useTranslations();
  const { count, plain } = boxesOf(useCart()?.lines ?? [], id);
  const more = useRef<HTMLButtonElement>(null);
  const [isFull, setIsFull] = useState(false);

  // Both look at what the browser has now: a finger is faster than React, and another tab may have changed it
  const add = () => {
    const { lines } = readCart();
    if (boxesOf(lines, id).count >= max) return;
    const next = addLine(lines, { id: newKey(), productId: id, quantity: 1, extras: [], seenFils: fils });
    setIsFull(!next);
    if (next) changeCart({ lines: next, last: stage });
  };
  const takeOut = () => {
    const { lines } = readCart();
    const { count, plain } = boxesOf(lines, id);
    if (!plain) return;
    setIsFull(false);
    const isLast = plain.quantity === 1;
    changeCart({ lines: isLast ? removeLine(lines, plain.id) : setQuantity(lines, plain.id, plain.quantity - 1) });
    if (count === 1) more.current?.focus(); // the button that was pressed goes away
  };

  return (
    <>
      <fieldset aria-label={name} className="buy">
        {count > 0 && <Step by={-1} isOff={!plain} onClick={takeOut} />}
        <output>{count > 0 && count}</output>
        {/* One button, whatever it says: so the thumb and the keyboard stay on it */}
        <button
          ref={more}
          type="button"
          aria-label={count > 0 ? t('common.step.more') : t('list.addOne', { name })}
          aria-disabled={count >= max || undefined}
          onClick={add}
          className={count > 0 ? 'step' : 'h-11 px-3.5'}
        >
          {count > 0 ? '+' : <span className="text-link">{t('list.add')}</span>}
        </button>
      </fieldset>
      <p role="status" className={isRare && !isFull ? 'sr-only' : undefined}>
        {isFull
          ? t('item.full')
          : count >= max && (max < MAX_QUANTITY ? <Note note={{ code: 'LEFT', count: max }} /> : t('cart.limit'))}
      </p>
    </>
  );
}
