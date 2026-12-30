'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useEffect, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { OrderStatus } from '@/generated/prisma/enums';
import { wordFor } from '@/lib/status';
import { type Shown, useMove } from './use-move';

type Next = Exclude<OrderStatus, 'AWAITING_PAYMENT' | 'NEW' | 'CANCELLED'>;
type Props = {
  order: Shown;
  to: Next;
  isPickup: boolean;
  /** When it is due, in words, if it would leave on a day before that */
  early?: string;
};

/** Stands where another button was just pressed. It rests longer than two quick taps, shorter than anybody waits. */
function Rested({ rests = true, busy, ...props }: ComponentProps<typeof Button> & { rests?: boolean }) {
  const [isResting, setIsResting] = useState(rests);
  useEffect(() => {
    const rested = setTimeout(() => setIsResting(false), 1500);
    return () => clearTimeout(rested);
  }, []);
  return <Button busy={busy || isResting} {...props} />;
}

/**
 * The one thing to do now, as one large button at the lower edge. It may send an email that nobody can take back: so it
 * rests for a moment after the step before, and asks when a box would leave days too early.
 */
export function NextStep({ order, to, isPickup, early }: Props) {
  const t = useTranslations('admin');
  const { isMoving, error, setError, move } = useMove(order);
  const [isAsking, setIsAsking] = useState(false);
  // A step was made while this page was open, here or on another device: now the next one stands under the thumb
  const [seen, setSeen] = useState({ to, rests: false });
  if (seen.to !== to) {
    setSeen({ to, rests: true });
    setIsAsking(false);
    setError(undefined);
  }
  const go = async () => {
    await move(to, { tell: true });
    setIsAsking(false);
  };
  const close = () => isMoving || setIsAsking(false);
  const label = t(`next.${wordFor(to, isPickup)}`);
  return (
    <Bar>
      <div role="alert" className="basis-full font-medium text-danger empty:hidden">
        {error}
      </div>
      <Rested key={to} rests={seen.rests} busy={isMoving} onClick={early ? () => setIsAsking(true) : go}>
        {label}
      </Rested>
      {isAsking && early && (
        <Dialog title={t('next.early')} text={t('next.earlyText', { when: early })} onClose={close}>
          <Button kind="quiet" onClick={close}>
            {t('next.wait')}
          </Button>
          <Rested busy={isMoving} onClick={go}>
            {label}
          </Rested>
        </Dialog>
      )}
    </Bar>
  );
}
