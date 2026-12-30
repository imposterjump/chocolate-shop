import { getLocale, getTranslations } from 'next-intl/server';
import { Amounts } from '@/components/shop/order/amounts';
import { Back } from '@/components/ui/back';
import { Fold } from '@/components/ui/fold';
import { LinkButton } from '@/components/ui/link-button';
import { OrderStatus } from '@/generated/prisma/enums';
import { Link } from '@/i18n/navigation';
import { EMPTY } from '@/lib/checkout';
import { dubaiDay } from '@/lib/dates';
import { nameIn } from '@/lib/item';
import { sayWhere } from '@/lib/order-desk';
import { showPhone } from '@/lib/phone';
import { isLate, isOver } from '@/lib/status';
import type { Translator } from '@/lib/types';
import { momentText, whenText } from '@/lib/when';
import { subjectOf } from '@/server/notifications/messages';
import type { TeamOrder } from '@/server/queries/order-desk';
import { listRefunds } from '@/server/queries/payments';
import { getBranches } from '@/server/queries/settings';
import { getTimes } from '@/server/queries/times';
import { messageOf, toSendAgain } from '@/server/rules/messages';
import { effectsOf, nextStatus } from '@/server/rules/status';
import { Reach } from '../reach';
import { CancelOrder } from './cancel';
import { ChangeStatus, type Choice } from './change-status';
import { Close } from './close';
import { Collect } from './collect';
import { EditDetails } from './edit';
import { GiveBack } from './give-back';
import { History } from './history';
import { NextStep } from './next-step';
import { AddNote } from './note';
import { Place } from './place';
import { SendAgain } from './send-again';
import { Status } from './status';
import type { TimesFor } from './time-choice';
import { ToMake } from './to-make';
import { ToTop } from './to-top';

type Props = { order: TeamOrder; isOwner: boolean; back: string };

/** Everything about one order, in the order in which it is needed (PAGES 4.3). */
export async function Details({ order, isOwner, back }: Props) {
  const now = new Date();
  const { id, number, status, contactName, contactPhone, contactEmail, dueFrom, dueUntil, paymentMethod } = order;
  const overSince = order.deliveredAt ?? order.cancelledAt;
  const isPickup = order.branchId !== null;
  const shown = { id, number, status };
  const note = order.events.findLast(({ type }) => type === 'NOTE')?.message;
  const next = nextStatus(status);
  const choices = choicesOf(order, dueUntil <= now);
  const [t, locale, refunds, branches, times] = await Promise.all([
    getTranslations(),
    getLocale(),
    isOwner ? listRefunds(id) : [],
    getBranches(),
    timesFor(order, now),
  ]);
  const when = whenText(t, locale, { from: dueFrom, until: dueUntil }, now);
  return (
    <section className="details" aria-labelledby="order">
      <ToTop key={number} />
      <div className="wrap-anywhere">
        <div className="mb-1 flex items-center gap-4">
          <Back to={back} className="xl:hidden" />
          <h1 id="order">{t('order.number', { number })}</h1>
          {/* To its own row, where the keyboard goes on */}
          <Close to={`${back}#order-${number}`} />
        </div>
        <p className="flex flex-wrap gap-x-6">
          <bdi>{contactName}</bdi>
          <Link href={`/admin/orders${sayWhere({ client: order.customerId })}`} className="text-link">
            {t('admin.one.allOf')}
          </Link>
        </p>
        <Reach phone={contactPhone} email={contactEmail} />
        <p className="mt-2 font-medium first-letter:uppercase">
          {when} {isLate(order, now) && <b className="text-danger">{t('admin.orders.late')}</b>}
        </p>
        <p className="flex flex-wrap items-center gap-x-3">
          <Status status={status} isPickup={isPickup} />
          {overSince && (
            // So wide that "Placed" begins a new line on a phone
            <span className="text-muted grow basis-1/2 text-sm">{momentText(t, locale, overSince, now)}</span>
          )}
          <span className="text-muted text-sm">
            {t('admin.one.placed', { when: momentText(t, locale, order.placedAt, now) })}
          </span>
        </p>
        {note && (
          <div className="mt-3">
            <p className="text-muted text-sm">{t('admin.one.internal')}</p>
            <p className="line-clamp-4">
              <bdi>{note}</bdi>
            </p>
          </div>
        )}
      </div>
      <ToMake order={order} />
      <Place order={order} />
      <Collect order={order} />
      {refunds.map(({ id, amountFils }) => (
        <GiveBack key={id} id={id} fils={amountFils} />
      ))}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2.5">
        <EditDetails
          key={number}
          order={{ id, number, updatedAt: order.updatedAt }}
          isOver={isOver(status)}
          draft={draftOf(order)}
          // Its own branch too, when that one takes no new orders any more
          branches={[...branches, ...(order.branch && !order.branch.isActive ? [order.branch] : [])].map((branch) => ({
            id: branch.id,
            name: nameIn(locale, branch, ''),
          }))}
          {...times}
          now={now}
        />
        <CancelOrder
          key={`cancel ${number}`}
          order={shown}
          isOver={isOver(status)}
          says={cancelSays(t, order, isOwner)}
        />
        <ChangeStatus
          key={`change ${number}`}
          order={shown}
          isPickup={isPickup}
          choices={choices}
          {...times}
          now={now}
        />
        <LinkButton kind="quiet" href={`/admin/orders/${number}?print=1`}>
          {t('admin.one.print')}
        </LinkButton>
      </div>
      <Fold
        title={t('admin.one.totals')}
        hint={t(
          paymentMethod === 'CARD' ? 'checkout.how.card' : isPickup ? 'checkout.how.cashPickup' : 'checkout.how.cash',
        )}
      >
        <Amounts order={order} />
      </Fold>
      <AddNote id={id} />
      <div className="grid gap-3">
        <h2 id="history">{t('admin.one.history')}</h2>
        {toSendAgain(order).map(({ message, failed }) => (
          <SendAgain
            key={message}
            id={id}
            message={message}
            isMissing={failed}
            subject={subjectOf(t, message, order, locale, now)}
          />
        ))}
        <History order={order} now={now} />
      </div>
      {(next === 'PREPARING' || next === 'OUT_FOR_DELIVERY' || next === 'DELIVERED') && (
        <NextStep
          key={number}
          order={shown}
          to={next}
          isPickup={isPickup}
          early={next === 'OUT_FOR_DELIVERY' && !isPickup && dubaiDay(dueFrom) > dubaiDay(now) ? when : undefined}
        />
      )}
    </section>
  );
}

/**
 * What cancelling brings with it: where the box is by now, the stock, and the money, which only the owner gives back. Cash
 * counts as paid from "Delivered" on, and then there is nothing to cancel.
 */
const cancelSays = (t: Translator, order: TeamOrder, isOwner: boolean) =>
  [
    order.status === 'OUT_FOR_DELIVERY' && t(`admin.cancel.${order.branchId ? 'ready' : 'out'}`),
    t('admin.cancel.stock'),
    order.paymentStatus === 'PAID' && t(`admin.cancel.${isOwner ? 'giveBack' : 'ownerGivesBack'}`),
  ]
    .filter(Boolean)
    .join(' ');

/**
 * Every other status, and what it brings with it (BR-15). Nobody sets an order to waiting for its payment by hand, and
 * cancelling has a button of its own.
 */
function choicesOf(order: TeamOrder, isTimeOver: boolean): Choice[] {
  return Object.values(OrderStatus)
    .filter((to) => to !== order.status && to !== 'AWAITING_PAYMENT' && to !== 'CANCELLED')
    .map((to) => {
      const { stock, becomesCash, needsNewTime } = effectsOf({ ...order, isTimeOver }, to);
      const hints: Choice['hints'] = [];
      if (becomesCash) hints.push('unpaid');
      if (stock === 'TAKE') hints.push('back');
      const move = { from: order.status, to, isPickup: order.branchId !== null };
      const isNews = (hasNewTime: boolean) => messageOf({ ...move, hasNewTime }) !== null;
      return { to, hints, needsNewTime, news: isNews(false) ? 'always' : isNews(needsNewTime) ? 'newTime' : null };
    });
}

/** What the checkout knew when it was ordered, with what was corrected since. */
const draftOf = (order: TeamOrder) => ({
  ...EMPTY,
  isPickup: order.branchId !== null,
  branchId: order.branchId,
  emirate: order.emirate,
  area: order.area ?? '',
  line: order.addressLine ?? '',
  note: order.driverNote ?? '',
  name: order.contactName,
  phone: showPhone(order.contactPhone),
  email: order.contactEmail,
  isForOther: order.recipientName !== null,
  otherName: order.recipientName ?? '',
  otherPhone: order.recipientPhone ? showPhone(order.recipientPhone) : '',
});

/** The times that are not over yet. The one that the order has stands there first, if it can still be had. */
async function timesFor({ dueFrom, dueUntil, windowId, branchId }: TeamOrder, now: Date): Promise<TimesFor> {
  const { delivery, pickup } = await getTimes(now);
  const days = ((branchId && pickup) || delivery).days
    .map((day) => ({ ...day, windows: day.windows.filter(({ until }) => until > now) }))
    .filter(({ windows }) => windows.length > 0);
  const all = days.flatMap(({ day, windows }) =>
    windows.map(({ id, from, until }) => ({ when: { day, windowId: id }, from, until })),
  );
  const its = all.find(({ when }) => when.day === dubaiDay(dueFrom) && when.windowId === windowId);
  // The owner may have moved it since. Then it is a new time for this order
  const isStill = its && +its.from === +dueFrom && +its.until === +dueUntil;
  return { days, first: (its ?? all[0])?.when ?? null, present: isStill ? its.when : null };
}
