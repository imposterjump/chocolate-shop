'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { changeCart, readCart, useCart } from '@/components/shop/cart/use-cart';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { goBack } from '@/components/ui/focus-on-change';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { Quantity } from '@/components/ui/quantity';
import { useRouter } from '@/i18n/navigation';
import { addLine, type Cart, replaceLine } from '@/lib/cart';
import { ringAround } from '@/lib/ground/load';
import { newKey } from '@/lib/key';
import { MAX_QUANTITY } from '@/lib/limits';
import { lineFils } from '@/lib/money';
import { isCalm } from '@/lib/movement';
import { showOpened } from '@/lib/opened';
import { forget, recall, remember } from '@/lib/session';
import type { CartLine } from '@/lib/types';
import { Gift, type GiftExtra, type Wishes } from './gift';

type Props = {
  id: string;
  /** What the stage of the cart shows of it */
  stage: NonNullable<Cart['last']>;
  fils: number;
  /** How many one order can have. 0: it cannot be ordered now */
  max: number;
  /** The page says already how many are left */
  isRare: boolean;
  extras: GiftExtra[];
  giftHint: string;
  /** What it contains, below everything that can be chosen */
  contents: ReactNode;
  children: ReactNode;
};
type Choice = Wishes & { quantity: number };

const NOTHING: Choice = { quantity: 1, name: '', extras: {} };
const choiceOf = ({ quantity, inscription = '', extras }: CartLine): Choice => ({
  quantity,
  name: inscription,
  extras: Object.fromEntries(extras.map(({ extraId, text = '' }) => [extraId, text])),
});
/** What waits in this tab, on top of the line of the cart that is changed */
function readChoice(key: string, lineId: string | null, id: string): Choice {
  const line = readCart().lines.find((line) => line.id === lineId && line.productId === id);
  return { ...(line ? choiceOf(line) : NOTHING), ...JSON.parse(recall(key) ?? '{}') };
}

/** The slab beside a chocolate: what the page says about it, what can be chosen, and the button with the exact price. */
export function Choose({ id, stage, fils, max, isRare, extras, giftHint, contents, children }: Props) {
  const t = useTranslations('item');
  const { slug, hasPlaque } = stage;
  const router = useRouter();
  const lineId = useSearchParams().get('line'); // it comes from the cart, to be changed
  const isChange = useCart()?.lines.some((line) => line.id === lineId && line.productId === id) ?? false;
  const [choice, setChoice] = useState(NOTHING);
  const [wasGift, setWasGift] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  const quantity = Math.min(choice.quantity, max); // somebody else may have bought some meanwhile
  const chosen = extras.filter(({ id }) => choice.extras[id] !== undefined); // an extra may be switched off meanwhile

  // The other language is another document, so what was chosen waits in the browser
  const key = `choice ${lineId ?? slug}`;
  const newest = useRef<Choice>(undefined); // the same as `choice`, without waiting until React has drawn
  useEffect(() => {
    const kept = readChoice(key, lineId, id);
    newest.current = kept;
    setChoice(kept);
    setWasGift(kept.name !== '' || Object.keys(kept.extras).length > 0);
  }, [key, lineId, id]);
  // Whoever comes from the cart to change a gift finds it in sight
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const gift = lineId && wasGift && form.current?.querySelector('summary');
    if (gift) showOpened(gift);
  }, [lineId, wasGift]);
  /** `how` says what changes, seen from before: several fields may tell something before React has drawn once */
  const change = (how: (before: Choice) => Partial<Choice>) => {
    if (isLeaving) return; // it is in the cart already
    const before = newest.current ?? readChoice(key, lineId, id); // typed before the effect above
    const next = { ...before, ...how(before) };
    newest.current = next;
    setChoice(next);
    remember(key, JSON.stringify(next));
  };

  /** Into the cart at once. Then a ring runs through the liquid, and the cart takes the place of the slab. */
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (isLeaving) return;
    const { lines } = readCart();
    const line: CartLine = {
      id: isChange && lineId ? lineId : newKey(),
      productId: id,
      quantity,
      inscription: (hasPlaque && choice.name.trim()) || undefined,
      extras: chosen.map(({ id }) => ({ extraId: id, text: choice.extras[id]?.trim() || undefined })),
      seenFils: lineFils(fils, chosen, 1),
    };
    const next = isChange ? replaceLine(lines, line) : addLine(lines, line);
    if (!next) return setIsFull(true);
    changeCart({ lines: next, last: stage });
    forget(key);
    setIsLeaving(true);
    if (isChange) {
      if (!goBack(`/shop/${slug}`, router)) router.replace('/cart');
      return;
    }
    ringAround(document.querySelector('.stage'));
    leaving.current = setTimeout(() => router.push('/cart'), isCalm() ? 0 : 900);
  };

  return (
    <form ref={form} onSubmit={add} className="slab panel">
      <div>
        {children}
        {max > 0 && (
          <Gift
            hasPlaque={hasPlaque}
            extras={extras}
            hint={giftHint}
            wishes={choice}
            onChange={change}
            isOpen={wasGift}
          />
        )}
        {contents}
      </div>
      {max > 0 && (
        <Bar>
          <p role="status" className={isRare && !isFull ? 'sr-only' : 'why'}>
            {isFull
              ? t('full')
              : quantity === max && (max < MAX_QUANTITY ? <Note note={{ code: 'LEFT', count: max }} /> : t('limit'))}
          </p>
          <Quantity value={quantity} max={max} onChange={(quantity) => change(() => ({ quantity }))} />
          <Button type="submit" busy={isLeaving}>
            {t(isChange ? 'save' : 'add')}
            <span>
              <Price fils={lineFils(fils, chosen, quantity)} />
            </span>
          </Button>
        </Bar>
      )}
    </form>
  );
}
