'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/link-button';
import { Skeleton } from '@/components/ui/skeleton';
import { Thumb } from '@/components/ui/thumb';
import type { Emirate } from '@/generated/prisma/enums';
import { Link, useRouter } from '@/i18n/navigation';
import { type Draft, keepDraft, readDraft, shownOf } from '@/lib/checkout';
import { missingIn } from '@/lib/order-schema';
import { timeOf } from '@/lib/times';
import type { Times } from '@/lib/types';
import { Total } from '../cart/total';
import { useCart } from '../cart/use-cart';
import { useLines } from '../cart/use-lines';
import { How } from './how';
import { LookLine } from './look';
import type { Branch, Part } from './part';
import { Sums } from './sums';
import { Way } from './way';
import { When } from './when';
import { Address, Branches } from './where';
import { Who } from './who';
import { Wrong } from './wrong';

/** What the shop offers at this moment. */
type Shop = {
  now: Date;
  delivery: Times;
  /** Null: the shop only delivers */
  pickup: Times | null;
  hours: { delivery: number; pickup: number };
  emirates: Emirate[];
  branches: Branch[];
  hasCard: boolean;
};

/** Cart and answers are known to the browser alone. Until it has read them there are only shapes. */
export function Checkout(shop: Shop) {
  const t = useTranslations('common');
  if (useCart()) return <Form {...shop} />;
  return (
    <div role="status">
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-[60svh] w-full" />
    </div>
  );
}

function Form({ now, delivery, pickup, hours, emirates, branches, hasCard }: Shop) {
  const t = useTranslations();
  const router = useRouter();
  // The emirate that stands there from the beginning is an answer too, when the shop stops delivering there
  const [answers, setAnswers] = useState(() => {
    const kept = readDraft();
    return { ...kept, emirate: kept.emirate ?? emirates[0] ?? null };
  });
  const [told, setTold] = useState<(keyof Draft)[]>([]);

  const draft = shownOf(answers, { emirates, branches, hasCard });
  const { isPickup } = draft;
  useEffect(() => keepDraft({ ...answers, isPickup }), [answers, isPickup]); // the cart asks the same way
  const times = (isPickup && pickup) || delivery;
  const time = timeOf(times, draft.when);
  const { isEmpty, rows, quote, state } = useLines({ isPickup });
  useEffect(() => {
    if (isEmpty) router.replace('/cart');
  }, [isEmpty, router]);

  const missing = missingIn(draft);
  const part: Part = {
    draft,
    change: (news) => setAnswers((before) => ({ ...before, ...news })),
    missing: (field) => {
      const what = told.includes(field) && missing[field];
      if (!what) return null;
      const number = (words: ReactNode) => (
        <bdi dir="ltr" className="whitespace-nowrap">
          {words}
        </bdi>
      );
      return t.rich(`checkout.missing.${what}`, { ltr: number });
    },
    leave: (field) => {
      if (draft[field] && missing[field]) setTold([...told, field]);
    },
  };
  // What was chosen is not offered any more
  const { emirate, branchId } = answers;
  const isPickupGone = answers.isPickup && !draft.isPickup;
  const branchNews = branchId && branchId !== draft.branchId && t('errors.PICKUP_CLOSED');
  const areaNews =
    emirate && emirate !== draft.emirate && t('errors.AREA_CLOSED', { place: t(`common.emirate.${emirate}`) });

  const lines = rows.flatMap(({ line, known }) => (known ? [{ ...known, quantity: line.quantity }] : []));
  const list = (tabIndex?: number) => (
    <ul tabIndex={tabIndex} className="packed">
      {lines.map((line) => (
        <LookLine key={line.id} line={line} />
      ))}
    </ul>
  );

  const place = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setAnswers({ ...answers, isPickup }); // that there is no pickup any more was read
    setTold(Object.keys(missing) as (keyof Draft)[]);
    requestAnimationFrame(() => {
      const first = form.querySelector<HTMLElement>('[aria-invalid="true"], [data-wrong]');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'center' });
    });
  };
  /** "Next" on the keyboard of a phone goes to the next field. It must never send a form that is half full. */
  const goOn = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    const fields = [...event.currentTarget.querySelectorAll<HTMLElement>('.input')];
    const at = fields.indexOf(event.target);
    if (at < 0) return;
    if (fields[at + 1]) fields[at + 1]?.focus();
    else event.target.blur();
  };

  return (
    <form noValidate onSubmit={place} onKeyDown={goOn} className="checkout">
      <details className="look group">
        <summary>
          <span className="flex gap-1">
            {lines.slice(0, 3).map(({ id, photo }) => (
              <Thumb key={id} photo={photo ?? undefined} />
            ))}
          </span>
          <span>{quote && t('common.items', { count: quote.itemCount })}</span>
          <span className="text-link ms-auto">
            <span className="group-open:hidden">{t('checkout.show')}</span>
            <span className="hidden group-open:inline">{t('checkout.hide')}</span>
          </span>
        </summary>
        {list()}
        <TextLink href="/cart">{t('common.do.change')}</TextLink>
      </details>

      <div className="asks">
        {pickup && <Way {...part} fee={quote?.feeIfDeliveredFils} />}
        {isPickupGone && <Wrong>{t('errors.PICKUP_CLOSED')}</Wrong>}
        <When {...part} times={times} time={time} hours={isPickup ? hours.pickup : hours.delivery} now={now} />
        {isPickup ? (
          <Branches {...part} branches={branches} news={branchNews} />
        ) : (
          <Address {...part} emirates={emirates} news={areaNews} />
        )}
        <Who {...part} />
        <How {...part} hasCard={hasCard} />
      </div>

      <aside aria-label={t('checkout.sum.title')} className="order">
        <div className="flex items-baseline justify-between gap-4 max-md:hidden">
          <h2 className="display">{t('checkout.sum.title')}</h2>
          <TextLink href="/cart">{t('common.do.change')}</TextLink>
        </div>
        {/* It scrolls when it is long, and Safari reaches that with the keys only like this */}
        <div className="contents max-md:hidden">{list(0)}</div>
        <div className="sums">
          <Sums quote={quote} isPickup={isPickup} />
        </div>
        <Bar>
          <Total quote={quote} state={state} label={t('checkout.sum.total')} />
          <Button type="submit">{t('checkout.place')}</Button>
        </Bar>
        <p className="note">
          {quote && quote.vatRateBps > 0 && `${t('checkout.sum.vat')} `}
          {t.rich('checkout.sum.accept', {
            link: (words) => (
              <Link href="/terms" className="text-link">
                {words}
              </Link>
            ),
          })}
        </p>
      </aside>
    </form>
  );
}
