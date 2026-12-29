'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { Quantity } from '@/components/ui/quantity';
import { ringAround } from '@/lib/ground/load';
import { MAX_QUANTITY } from '@/lib/limits';
import { lineFils } from '@/lib/money';
import { recall, remember } from '@/lib/session';
import { Gift, type GiftExtra, type Wishes } from './gift';

type Props = {
  slug: string;
  fils: number;
  /** How many one order can have. 0: it cannot be ordered now */
  max: number;
  /** The page says already how many are left */
  isRare: boolean;
  hasPlaque: boolean;
  extras: GiftExtra[];
  giftHint: string;
  /** What it contains, below everything that can be chosen */
  contents: ReactNode;
  children: ReactNode;
};
type Choice = Wishes & { quantity: number };

const NOTHING: Choice = { quantity: 1, name: '', extras: {} };

/** The slab beside a chocolate: what the page says about it, what can be chosen, and the button with the exact price. */
export function Choose({ slug, fils, max, isRare, hasPlaque, extras, giftHint, contents, children }: Props) {
  const t = useTranslations('item');
  const [choice, setChoice] = useState(NOTHING);
  const [wasGift, setWasGift] = useState(false);
  const quantity = Math.min(choice.quantity, max); // somebody else may have bought some meanwhile
  const chosen = extras.filter(({ id }) => choice.extras[id] !== undefined); // an extra may be switched off meanwhile

  // The other language is another document, so what was chosen waits in the browser
  const key = `choice ${slug}`;
  useEffect(() => {
    const kept: Choice = { ...NOTHING, ...JSON.parse(recall(key) ?? '{}') };
    setChoice(kept);
    setWasGift(kept.name !== '' || Object.keys(kept.extras).length > 0);
  }, [key]);
  const change = (news: Partial<Choice>) => {
    const next = { ...choice, ...news };
    setChoice(next);
    remember(key, JSON.stringify(next));
  };

  // Until Phase 3 there is no cart: the liquid answers, nothing is stored
  const add = (event: FormEvent) => {
    event.preventDefault();
    ringAround(document.querySelector('.stage'));
  };

  return (
    <form onSubmit={add} className="slab panel">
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
          <p role="status" className={isRare ? 'sr-only' : 'why'}>
            {quantity === max && (max < MAX_QUANTITY ? <Note note={{ code: 'LEFT', count: max }} /> : t('limit'))}
          </p>
          <Quantity value={quantity} max={max} onChange={(quantity) => change({ quantity })} />
          <Button type="submit">
            {t('add')}
            <span>
              <Price fils={lineFils(fils, chosen, quantity)} />
            </span>
          </Button>
        </Bar>
      )}
    </form>
  );
}
