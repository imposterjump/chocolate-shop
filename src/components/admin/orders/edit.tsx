'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { OptionRow } from '@/components/ui/option-row';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { Emirate } from '@/generated/prisma/enums';
import type { Draft } from '@/lib/checkout';
import { TEXT } from '@/lib/limits';
import { Details, detailsOf, missingIn } from '@/lib/order-schema';
import { answerOf } from '@/lib/result';
import type { When } from '@/lib/types';
import { editOrder } from '@/server/actions/admin/orders';
import { TimeChoice, type TimesFor } from './time-choice';
import { useSayFailure } from './use-move';

type Props = TimesFor & {
  order: { id: string; number: number; updatedAt: Date };
  /** Nothing can be changed any more. If that happens while somebody types, they read it when they save */
  isOver: boolean;
  /** The order in the shape of the checkout, so that both check the same */
  draft: Draft;
  branches: { id: string; name: string }[];
  now: Date;
};
type Typed = 'area' | 'line' | 'note' | 'name' | 'phone' | 'email' | 'otherName' | 'otherPhone';

/** "Edit details": where it goes, who gets it, and when (FR-AOR-09). What is in the boxes cannot be changed. */
export function EditDetails({ order, isOver, draft: start, branches, days, first, present, now }: Props) {
  const t = useTranslations();
  // Null: closed. It keeps the order as it was when it was opened, so that nobody overwrites what they have not seen
  const [open, setOpen] = useState<{ draft: Draft; updatedAt: Date } | null>(null);
  const [when, setWhen] = useState<When | null>(null);
  const [tell, setTell] = useState(true);
  const [isTold, setIsTold] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string>();
  const say = useSayFailure(setError);
  const close = () => isBusy || setOpen(null);
  const begin = () => {
    setOpen({ draft: start, updatedAt: order.updatedAt });
    setWhen(null);
    setTell(true);
    setIsTold(false);
    setError(undefined);
  };
  const button = !isOver && (
    <Button kind="quiet" onClick={begin}>
      {t('admin.one.edit')}
    </Button>
  );
  if (!open) return button;

  const { draft, updatedAt } = open;
  const change = (news: Partial<Draft>) => setOpen({ updatedAt, draft: { ...draft, ...news } });
  const missing = missingIn(draft);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const details = Details.safeParse(detailsOf(draft));
    setIsTold(true);
    const wrong = [...event.currentTarget.elements].find((one) => (one.getAttribute('name') ?? '') in missing);
    if (wrong) {
      (wrong as HTMLElement).focus({ preventScroll: true });
      return wrong.scrollIntoView({ block: 'center' }); // Safari would cut it off
    }
    if (isBusy || !details.success) return;
    setIsBusy(true);
    setError(undefined);
    const answer = await answerOf(
      editOrder({ id: order.id, updatedAt, details: details.data, when: when ?? undefined, tell }),
    );
    setIsBusy(false);
    if (answer.ok) {
      setOpen(null);
      toast(t('admin.save.saved'));
    } else {
      say(answer.error);
      if (answer.error.code === 'STATUS_CHANGED') setOpen(null);
      if (answer.error.code === 'CHANGED_MEANWHILE') setError((said) => `${said} ${t('admin.one.openAgain')}`);
    }
  };
  const field = (name: Typed, label: string, more?: Omit<ComponentProps<typeof Field>, 'label'>) => {
    const what = isTold && missing[name];
    return (
      <Field
        label={label}
        name={name}
        value={draft[name]}
        onChange={({ target }) => change({ [name]: target.value })}
        error={what && t.rich(`checkout.missing.${what}`, { ltr: (words) => <bdi dir="ltr">{words}</bdi> })}
        maxLength={TEXT.name}
        dir={draft[name] ? 'auto' : undefined} // an address in the other script begins on its own side
        autoComplete="off"
        {...more}
      />
    );
  };
  const phone = { type: 'tel', dir: 'ltr', maxLength: 40 } as const;
  return (
    <>
      {button}
      <Dialog title={t('admin.one.edit')} text={t('order.number', { number: order.number })} onClose={close}>
        <form method="post" noValidate onSubmit={save} className="grid grid-cols-1 gap-4 sm:col-span-2">
          {draft.isPickup ? (
            <Select
              label={t('checkout.where.titleBranches')}
              value={draft.branchId ?? ''}
              options={branches.map(({ id, name }) => [id, name])}
              onChange={(branchId) => change({ branchId })}
            />
          ) : (
            <>
              <Select
                label={t('checkout.where.emirate')}
                value={draft.emirate ?? ''}
                options={Object.values(Emirate).map((emirate) => [emirate, t(`common.emirate.${emirate}`)])}
                onChange={(emirate) => change({ emirate })}
              />
              {field('area', t('checkout.where.area'))}
              {field('line', t('checkout.where.line'), { maxLength: TEXT.line })}
              {field('note', t('checkout.where.note'), { maxLength: TEXT.note, optional: true })}
            </>
          )}
          {field('name', t('checkout.who.name'))}
          {field('phone', t('checkout.who.mobile'), phone)}
          {field('email', t('checkout.who.email'), { type: 'email', dir: 'ltr', maxLength: 254 })}
          {!draft.isPickup && (
            <OptionRow
              type="checkbox"
              label={t('checkout.who.other')}
              checked={draft.isForOther}
              onChange={({ target }) => change({ isForOther: target.checked })}
            />
          )}
          {!draft.isPickup && draft.isForOther && (
            <>
              {field('otherName', t('checkout.who.otherName'))}
              {field('otherPhone', t('checkout.who.otherMobile'), phone)}
            </>
          )}
          {first && (
            <OptionRow
              type="checkbox"
              label={t('admin.change.newTime')}
              checked={when !== null}
              onChange={({ target }) => setWhen(target.checked ? first : null)}
            />
          )}
          {when && (
            <TimeChoice
              days={days}
              present={present}
              value={when}
              onChange={setWhen}
              now={now}
              tell={{ isOn: tell, onChange: setTell }}
            />
          )}
          <div className="dialog-end">
            <p role="alert" className="font-medium text-danger empty:hidden">
              {error}
            </p>
            <Button kind="quiet" onClick={close}>
              {t('admin.change.keep')}
            </Button>
            <Button type="submit" busy={isBusy}>
              {t('common.do.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
