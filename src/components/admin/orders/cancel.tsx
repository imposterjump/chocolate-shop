'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { TEXT } from '@/lib/limits';
import { TellRow } from './tell-row';
import { type Shown, useMove } from './use-move';

type Props = {
  order: Shown;
  /** Nothing to cancel any more. If that happens while somebody types, they read it when they press */
  isOver: boolean;
  /** What becomes of the boxes and the money */
  says: string;
};

/** For somebody who calls: one button, one question, and the customer hears of it unless the team wants otherwise (FR-AOR-12). */
export function CancelOrder({ order, isOver, says }: Props) {
  const t = useTranslations();
  // Undefined: closed. It keeps the order as it was when it was opened, as "Change status" does
  const [asked, setAsked] = useState<{ order: Shown; says: string }>();
  const { isMoving, error, setError, move } = useMove(asked?.order ?? order);
  const [note, setNote] = useState('');
  const [tell, setTell] = useState(true);

  const open = () => {
    setNote('');
    setTell(true);
    setError(undefined);
    setAsked({ order, says });
  };
  const close = () => isMoving || setAsked(undefined);
  const cancel = async () => {
    const answer = await move('CANCELLED', { note, tell });
    if (answer?.ok || answer?.error.code === 'STATUS_CHANGED') setAsked(undefined);
    if (answer?.ok) toast(t('admin.cancel.done')); // the status stands above, out of sight
  };
  return (
    <>
      {!isOver && (
        <Button kind="quiet" onClick={open}>
          {t('order.change.cancel')}
        </Button>
      )}
      {asked && (
        <Dialog title={t('order.cancel.title')} text={t('order.number', { number: order.number })} onClose={close}>
          <div className="grid gap-5 sm:col-span-2">
            <p>{asked.says}</p>
            <TellRow isOn={tell} onChange={setTell} />
            <Field
              label={t('admin.change.reason')}
              optional
              value={note}
              onChange={({ target }) => setNote(target.value)}
              maxLength={TEXT.teamNote}
            />
          </div>
          <div className="dialog-end sm:col-span-2">
            <p role="alert" className="font-medium text-danger empty:hidden">
              {error}
            </p>
            <Button kind="quiet" onClick={close}>
              {t('order.cancel.keep')}
            </Button>
            <Button busy={isMoving} onClick={cancel}>
              {t('order.change.cancel')}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
