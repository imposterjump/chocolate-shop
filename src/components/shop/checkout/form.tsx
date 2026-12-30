import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Thumb } from '@/components/ui/thumb';
import { Link, useRouter } from '@/i18n/navigation';
import { type Draft, EMPTY, keepDraft, readDraft, shownOf } from '@/lib/checkout';
import { goOn } from '@/lib/keyboard';
import { Details, detailsOf, missingIn } from '@/lib/order-schema';
import { timeOf } from '@/lib/times';
import type { Quote } from '@/lib/types';
import { Total } from '../cart/total';
import { readCart } from '../cart/use-cart';
import { useLines } from '../cart/use-lines';
import { How } from './how';
import { lead } from './lead';
import { Packed, packed } from './look';
import { Mine } from './mine';
import type { Part, Shop } from './part';
import { Said } from './said';
import { type BadCode, Sums } from './sums';
import { type Refused, useOrder } from './use-order';
import { Way } from './way';
import { When } from './when';
import { Address, Branches } from './where';
import { Who } from './who';
import { Wrong } from './wrong';

type Props = Shop & {
  /** Another tab has ordered from this cart meanwhile */
  onReopen: () => void;
};

/** The questions, the order beside them, and what the shop answers to "Place order" (FR-CHK-01 to 16). */
export function Form({ now, delivery, pickup, hours, known, codes, phone, onReopen, ...shop }: Props) {
  const { emirates, branches, hasCard } = shop;
  const t = useTranslations();
  const router = useRouter();
  const [start] = useState<Draft>({ ...EMPTY, emirate: emirates[0] ?? null, ...known });
  const [answers, setAnswers] = useState<Draft>(() => ({ ...start, ...readDraft() }));
  const [told, setTold] = useState<(keyof Draft)[]>([]);

  const draft = shownOf(answers, { emirates, branches, hasCard });
  const { isPickup } = draft;
  useEffect(() => keepDraft({ ...answers, isPickup }, start), [answers, isPickup, start]);
  const times = (isPickup && pickup) || delivery;
  const time = timeOf(times, draft.when);
  const cart = useLines({ isPickup, code: draft.code });
  const { isEmpty, quote, state } = cart;
  useEffect(() => {
    if (isEmpty) router.replace('/cart');
  }, [isEmpty, router]);
  const form = useRef<HTMLFormElement>(null);
  const { isBusy, isUnsure, refused, setRefused, send } = useOrder(cart, () => land());

  // A code that does not work is told once and forgotten, otherwise every new total would try it again
  const [badCode, setBadCode] = useState<BadCode>();
  const dropCode = (why: Refused) => {
    setBadCode({ code: draft.code, why });
    setAnswers((before) => ({ ...before, code: '' }));
  };
  const hear = useEffectEvent(({ code }: Quote) => {
    if (code?.failure && draft.code) dropCode(code.failure);
  });
  useEffect(() => {
    if (quote) hear(quote);
  }, [quote]);
  // Until the shop has answered, with the prices that were seen last
  const seenFils = cart.rows.reduce((sum, { line }) => sum + line.quantity * (line.seenFils ?? 0), 0);
  const isFitting = (mine: (typeof codes)[number]) => mine.minSubtotalFils <= (quote?.subtotalFils ?? seenFils);
  const fitting = codes.filter(isFitting);

  const missing = missingIn(draft);
  const part: Part = {
    draft,
    change: (news) => {
      setAnswers((before) => ({ ...before, ...news }));
      setRefused(undefined);
    },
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

  const lines = packed(cart);
  const isBlocked = lines.some((line) => line.isBlocked);
  // Nobody orders for a total that is just changing. What is missing is shown at once all the same
  const isWaiting = state === 'ASKING' && Object.keys(missing).length === 0;
  // What the shop has refused is said where it can be changed. Everything else stands above the button
  const says = refused && <Said {...refused} now={now} phone={phone} />;
  const isAbout = (...codes: Refused['code'][]) => refused !== undefined && codes.includes(refused.code);
  const isNoPickup = isPickupGone || (!pickup && isAbout('PICKUP_CLOSED'));
  const isTime = isAbout('SLOT_FULL', 'SLOT_UNAVAILABLE', 'SLOT_TOO_SOON');
  const isPayment = isAbout('TOO_MANY_OPEN_ORDERS');
  const isCode = refused?.code.startsWith('CODE_') ?? false;
  const isSaid =
    isTime ||
    isPayment ||
    isCode ||
    (isBlocked && isAbout('OUT_OF_STOCK', 'NOT_AVAILABLE')) ||
    (areaNews && isAbout('AREA_CLOSED')) ||
    ((branchNews || isNoPickup) && isAbout('PICKUP_CLOSED'));

  /**
   * Leads to what is wrong. That pickup has ended, or that a time is gone, is told once and never ordered over. After that
   * the delivery or the time that stands there instead is chosen.
   */
  const land = () => {
    if (isPickupGone) {
      setRefused({ code: 'PICKUP_CLOSED' });
      setAnswers((before) => ({ ...before, isPickup }));
    } else if (time?.isGone) {
      if (!isTime) setRefused({ code: 'SLOT_UNAVAILABLE' });
      setAnswers((before) => ({ ...before, when: time.when }));
    }
    requestAnimationFrame(() => form.current && lead(form.current));
  };

  const place = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRefused(undefined);
    const details = Details.safeParse(detailsOf(draft));
    if (!details.success || !time || time.isGone || isPickupGone || (isBlocked && !isUnsure())) {
      setTold(Object.keys(missing) as (keyof Draft)[]);
      return land();
    }
    if (!quote || !draft.payment) return; // without a total its place says why
    if (readCart().ordered) return onReopen();
    const answer = await send({
      details: details.data,
      lines: lines.map(({ line }) => line),
      code: draft.code,
      totalSeenFils: quote.totalFils,
      when: time.when,
      timeSeen: { from: time.from, until: time.until },
      payment: draft.payment,
    });
    if (answer?.code.startsWith('CODE_')) dropCode(answer);
  };
  const count = quote && t('common.boxes', { count: quote.itemCount });

  return (
    <form ref={form} noValidate onSubmit={place} onKeyDown={goOn} className="checkout">
      <details className="look group">
        <summary>
          <span className="flex min-w-0 gap-1">
            {lines.slice(0, 3).map(({ line, known }) => (
              <Thumb key={line.id} photo={known.photo ?? undefined} />
            ))}
          </span>
          <span className="shrink-0">{count}</span>
          <span className="text-link ms-auto">
            <span className="group-open:hidden">{t('checkout.show')}</span>
            <span className="hidden group-open:inline">{t('checkout.hide')}</span>
          </span>
        </summary>
        <Packed cart={cart} onSettle={() => setRefused(undefined)} />
        <TextLink href="/cart">{t('common.do.change')}</TextLink>
      </details>

      <div className="asks">
        {fitting.length > 0 && (
          <Mine
            codes={fitting}
            quote={quote}
            code={draft.code}
            isAsking={state === 'ASKING'}
            bad={badCode}
            isRefused={isCode}
            now={now}
            onUse={(code) => part.change({ code })}
          />
        )}
        {pickup && <Way {...part} fee={quote?.feeIfDeliveredFils} />}
        {isNoPickup && <Wrong>{t('errors.PICKUP_CLOSED')}</Wrong>}
        <When
          {...part}
          times={times}
          time={time}
          hours={isPickup ? hours.pickup : hours.delivery}
          now={now}
          news={isTime && says}
        />
        {isPickup ? (
          <Branches {...part} branches={branches} news={branchNews} />
        ) : (
          <Address {...part} emirates={emirates} news={areaNews} />
        )}
        <Who {...part} />
        {quote?.totalFils !== 0 && <How {...part} hasCard={hasCard} news={isPayment && says} />}
      </div>

      <aside aria-label={t('checkout.sum.title')} className="order">
        <div className="flex items-baseline justify-between gap-4 max-md:hidden">
          <h2 className="display">{t('checkout.sum.title')}</h2>
          <span className="me-auto text-muted">{count}</span>
          <TextLink href="/cart">{t('common.do.change')}</TextLink>
        </div>
        {/* It scrolls when it is long, and Safari reaches that with the keys only like this */}
        <div className="contents max-md:hidden">
          <Packed cart={cart} onSettle={() => setRefused(undefined)} tabIndex={0} />
        </div>
        <div className="sums">
          <Sums
            quote={quote}
            isPickup={isPickup}
            code={draft.code}
            codes={quote ? codes.filter((mine) => !isFitting(mine)) : []}
            isAsking={state === 'ASKING'}
            bad={badCode}
            isAbove={fitting.some((mine) => mine.code === (draft.code || badCode?.code))}
            now={now}
            onCode={(code) => {
              if (code === '') setBadCode(undefined);
              part.change({ code });
            }}
          />
        </div>
        <Bar>
          {says && !isSaid && (
            <p role="alert" className="basis-full font-medium text-danger">
              {says}
            </p>
          )}
          <Total quote={quote} state={state} label={t('checkout.sum.total')} />
          <Button type="submit" busy={isBusy || isWaiting}>
            <span>
              {quote && isAbout('PRICE_CHANGED')
                ? t.rich('checkout.placeFor', { price: () => <Price fils={quote.totalFils} /> })
                : t('checkout.place')}
            </span>
          </Button>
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
