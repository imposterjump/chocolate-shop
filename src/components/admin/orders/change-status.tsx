'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { OptionRow, Options } from '@/components/ui/option-row';
import { toast } from '@/components/ui/toast';
import type { OrderStatus } from '@/generated/prisma/enums';
import { TEXT } from '@/lib/limits';
import { wordFor } from '@/lib/status';
import { TellRow } from './tell-row';
import { TimeChoice, type TimesFor } from './time-choice';
import { type Shown, useMove } from './use-move';

/** One of the statuses it can get, and what that brings with it, as the server sees it (rules/status.ts). */
export type Choice = {
  to: OrderStatus;
  hints: ('unpaid' | 'cancel' | 'cancelPaid' | 'back')[];
  needsNewTime: boolean;
  /** What the customer can hear of it: something in any case, only that there is a new time, or nothing */
  news: 'always' | 'newTime' | null;
};

type Props = TimesFor & { order: Shown; isPickup: boolean; choices: Choice[]; now: Date };

/** Any status, also backwards, with a note and, where it is needed, a new time (FR-AOR-04). */
export function ChangeStatus({ order, isPickup, choices, days, first, present, now }: Props) {
  const t = useTranslations();
  // Undefined: closed. It keeps the order as it was when it was opened. If a colleague is faster, nothing disappears while
  // somebody types: they read it when they press, and only then it closes
  const [asked, setAsked] = useState<{ order: Shown; choices: Choice[] }>();
  const { isMoving, error, setError, move } = useMove(asked?.order ?? order);
  const [to, setTo] = useState<OrderStatus>();
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(first);
  const [tell, setTell] = useState(true);
  const chosen = asked?.choices.find((one) => one.to === to);

  const open = () => {
    setTo(undefined);
    setNote('');
    setWhen(first);
    setTell(true);
    setError(undefined);
    setAsked({ order, choices });
  };
  const close = () => isMoving || setAsked(undefined);
  const change = async () => {
    if (!chosen) return setError(t('admin.change.choose'));
    const answer = await move(chosen.to, { note, tell, when: (chosen.needsNewTime && when) || undefined });
    if (answer?.ok || answer?.error.code === 'STATUS_CHANGED') setAsked(undefined);
    if (!answer?.ok) return;
    // The status stands above, out of sight
    const news = answer.data.told.map((what) => t(`admin.change.${what === 'CODE_LIMIT' ? 'code' : 'full'}`));
    toast([t('admin.change.done'), ...news].join(' '));
  };
  return (
    <>
      <Button kind="quiet" onClick={open}>
        {t('admin.one.change')}
      </Button>
      {asked && (
        <Dialog title={t('admin.one.change')} text={t('order.number', { number: order.number })} onClose={close}>
          <div className="grid gap-5 sm:col-span-2">
            <Options question={t('admin.change.to')}>
              {asked.choices.map((one) => (
                <OptionRow
                  key={one.to}
                  type="radio"
                  name="to"
                  label={t(`admin.status.${wordFor(one.to, isPickup)}`)}
                  hint={one.to === to && one.hints.map((hint) => t(`admin.change.${hint}`)).join(' ')}
                  checked={one.to === to}
                  onChange={() => {
                    setTo(one.to);
                    setError(undefined);
                  }}
                />
              ))}
            </Options>
            {chosen?.needsNewTime && when && (
              <TimeChoice
                days={days}
                present={present}
                value={when}
                onChange={setWhen}
                now={now}
                tell={chosen.news === 'newTime' ? { isOn: tell, onChange: setTell } : undefined}
              />
            )}
            {chosen?.news === 'always' && (
              // Right below the statuses their last line is its first one too
              <div className={chosen.needsNewTime ? undefined : '-mt-5.25'}>
                <TellRow isOn={tell} onChange={setTell} />
              </div>
            )}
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
              {t('admin.change.keep')}
            </Button>
            <Button busy={isMoving} onClick={change}>
              {t('admin.change.do')}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
