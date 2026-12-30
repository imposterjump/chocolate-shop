'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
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

/**
 * The one thing to do now, as one large button at the lower edge. It may send an email that nobody can take back: so it
 * asks when a box would leave days too early, and rests for a moment where another button has just been pressed, longer
 * than two quick taps and shorter than anybody waits.
 */
export function NextStep({ order, to, isPickup, early }: Props) {
  const t = useTranslations('admin');
  const { isMoving, error, setError, move } = useMove(order);
  const [isAsking, setIsAsking] = useState(false);
  const [rest, setRest] = useState({ to, isOn: false });
  // A step was made while this page was open, here or on another device: now the next one stands under the thumb
  if (rest.to !== to) {
    setRest({ to, isOn: true });
    setIsAsking(false);
    setError(undefined);
  }
  useEffect(() => {
    if (!rest.isOn) return;
    const over = setTimeout(() => setRest({ to: rest.to, isOn: false }), 1500);
    return () => clearTimeout(over);
  }, [rest]);
  const isBusy = isMoving || rest.isOn;
  const ask = () => {
    setRest({ to, isOn: true }); // its answer comes up where the question was pressed
    setIsAsking(true);
  };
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
      <Button busy={isBusy} onClick={early ? ask : go}>
        {label}
      </Button>
      {isAsking && early && (
        <Dialog title={t('next.early')} text={t('next.earlyText', { when: early })} onClose={close}>
          <Button kind="quiet" onClick={close}>
            {t('next.wait')}
          </Button>
          <Button busy={isBusy} onClick={go}>
            {label}
          </Button>
        </Dialog>
      )}
    </Bar>
  );
}
