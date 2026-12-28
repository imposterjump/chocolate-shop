'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { Quantity } from '@/components/ui/quantity';
import { ringAround } from '@/lib/ground/load';
import { MAX_QUANTITY } from '@/lib/limits';

type Props = {
  fils: number;
  /** How many one order can have. 0 = sold out */
  max: number;
  /** The page says already how many are left */
  isRare: boolean;
  children: ReactNode;
};

/** The slab beside a chocolate: what the page says about it, and the button with the exact price. */
export function Choose({ fils, max, isRare, children }: Props) {
  const t = useTranslations('item');
  const [quantity, setQuantity] = useState(1);

  // Until Phase 3 there is no cart: the liquid answers, nothing is stored
  const add = (event: FormEvent) => {
    event.preventDefault();
    ringAround(document.querySelector('.stage'));
  };

  return (
    <form onSubmit={add} className="slab panel">
      <div>{children}</div>
      {max > 0 && (
        <Bar>
          <p role="status" className={isRare ? 'sr-only' : 'why'}>
            {quantity === max && (max < MAX_QUANTITY ? <Note note={{ code: 'LEFT', count: max }} /> : t('limit'))}
          </p>
          <Quantity value={quantity} max={max} onChange={setQuantity} />
          <Button type="submit">
            {t('add')}
            <span>
              <Price fils={fils * quantity} />
            </span>
          </Button>
        </Bar>
      )}
    </form>
  );
}
