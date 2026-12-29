'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { OptionRow, Options } from '@/components/ui/option-row';
import type { OrderStatus } from '@/generated/prisma/enums';
import { TEXT } from '@/lib/limits';
import { wordFor } from '@/lib/status';
import type { Times, When } from '@/lib/types';
import { TimeChoice } from './time-choice';
import { type Shown, useMove } from './use-move';

/** One of the statuses it can get, and what that brings with it, as the server sees it (rules/status.ts). */
export type Choice = {
  to: OrderStatus;
  hints: ('unpaid' | 'cancel' | 'cancelPaid' | 'back')[];
  needsNewTime: boolean;
  /** Whether there is something to tell the customer */
  hasMessage: boolean;
};

type Props = {
  order: Shown;
  isPickup: boolean;
  choices: Choice[];
  /** Every time that the team may choose, and the one that stands there first */
  days: Times['days'];
  first: When | null;
  now: Date;
};

/** Any status, also backwards, with a note and, where it is needed, a new time (FR-AOR-04). */
export function ChangeStatus({ order, isPickup, choices, days, first, now }: Props) {
  const t = useTranslations();
  const { isMoving, error, setError, move } = useMove(order);
  const [isOpen, setIsOpen] = useState(false);
  const [to, setTo] = useState<OrderStatus>();
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(first);
  const [tell, setTell] = useState(true);
  const chosen = choices.find((one) => one.to === to);

  const open = () => {
    setTo(undefined);
    setNote('');
    setWhen(first);
    setTell(true);
    setError(undefined);
    setIsOpen(true);
  };
  const close = () => isMoving || setIsOpen(false);
  const change = async () => {
    if (!chosen) return;
    const isDone = await move(chosen.to, { note, tell, when: (chosen.needsNewTime && when) || undefined });
    if (isDone) setIsOpen(false);
  };
  return (
    <>
      <Button kind="quiet" onClick={open}>
        {t('admin.one.change')}
      </Button>
      {isOpen && (
        <Dialog title={t('admin.one.change')} text={t('order.number', { number: order.number })} onClose={close}>
          <div className="grid gap-5 sm:col-span-2">
            <Options question={t('admin.change.to')}>
              {choices.map((one) => (
                <OptionRow
                  key={one.to}
                  type="radio"
                  name="to"
                  label={t(`admin.status.${wordFor(one.to, isPickup)}`)}
                  hint={one.to === to && one.hints.map((hint) => t(`admin.change.${hint}`)).join(' ')}
                  checked={one.to === to}
                  onChange={() => setTo(one.to)}
                />
              ))}
            </Options>
            {chosen?.needsNewTime && when && <TimeChoice days={days} value={when} onChange={setWhen} now={now} />}
            {chosen?.hasMessage && (
              // Right below the statuses their last line is its first one too
              <div className={chosen.needsNewTime ? undefined : '-mt-5.25'}>
                <OptionRow
                  type="checkbox"
                  label={t('admin.change.tell')}
                  checked={tell}
                  onChange={({ target }) => setTell(target.checked)}
                />
              </div>
            )}
            <Field
              label={t('admin.change.reason')}
              optional
              value={note}
              onChange={({ target }) => setNote(target.value)}
              maxLength={TEXT.teamNote}
            />
            <p role="alert" className="font-medium text-danger empty:hidden">
              {error}
            </p>
          </div>
          <Button kind="quiet" onClick={close}>
            {t('admin.change.keep')}
          </Button>
          <Button busy={isMoving} disabled={!chosen} onClick={change}>
            {t('admin.change.do')}
          </Button>
        </Dialog>
      )}
    </>
  );
}
