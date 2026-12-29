'use client';

import { useTranslations } from 'next-intl';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import type { OrderStatus } from '@/generated/prisma/enums';
import { wordFor } from '@/lib/status';
import { type Shown, useMove } from './use-move';

type Next = Exclude<OrderStatus, 'AWAITING_PAYMENT' | 'NEW' | 'CANCELLED'>;

/** The one thing to do now, as one large button at the lower edge. */
export function NextStep({ order, to, isPickup }: { order: Shown; to: Next; isPickup: boolean }) {
  const t = useTranslations('admin.next');
  const { isMoving, error, move } = useMove(order);
  return (
    <Bar>
      <div role="alert" className="basis-full font-medium text-danger empty:hidden">
        {error}
      </div>
      <Button busy={isMoving} onClick={() => move(to, { tell: true })}>
        {t(wordFor(to, isPickup))}
      </Button>
    </Bar>
  );
}
