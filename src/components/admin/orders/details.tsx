import { getLocale, getTranslations } from 'next-intl/server';
import { Amounts } from '@/components/shop/order/amounts';
import { Row } from '@/components/shop/row';
import { Fold } from '@/components/ui/fold';
import { TextLink } from '@/components/ui/link-button';
import { PhoneLink } from '@/components/ui/phone-link';
import { Price } from '@/components/ui/price';
import { OrderStatus } from '@/generated/prisma/enums';
import { EMPTY } from '@/lib/checkout';
import { dubaiDay } from '@/lib/dates';
import { nameIn } from '@/lib/item';
import { showPhone } from '@/lib/phone';
import { isOver } from '@/lib/status';
import type { When } from '@/lib/types';
import { whenText } from '@/lib/when';
import type { TeamOrder } from '@/server/queries/order-desk';
import { listRefunds } from '@/server/queries/payments';
import { getBranches } from '@/server/queries/settings';
import { getTimes } from '@/server/queries/times';
import { effectsOf, nextStatus } from '@/server/rules/status';
import { ChangeStatus, type Choice } from './change-status';
import { EditDetails } from './edit';
import { GiveBack } from './give-back';
import { History } from './history';
import { NextStep } from './next-step';
import { AddNote } from './note';
import { Place } from './place';
import { Status } from './status';
import { ToMake } from './to-make';
import { ToTop } from './to-top';

type Props = { order: TeamOrder; isOwner: boolean; back: string };

/** Everything about one order, in the order in which it is needed (PAGES 4.3). */
export async function Details({ order, isOwner, back }: Props) {
  const now = new Date();
  const { id, number, status, contactName, contactPhone, contactEmail, dueFrom, dueUntil, paymentMethod } = order;
  const isPickup = order.branchId !== null;
  const isLate = dueUntil <= now;
  const shown = { id, number, status };
  const next = nextStatus(status);
  const choices = choicesOf(order, isLate);
  const [t, locale, refunds, branches, times] = await Promise.all([
    getTranslations(),
    getLocale(),
    isOwner ? listRefunds(id) : [],
    getBranches(),
    timesFor(order, now),
  ]);
  return (
    <section className="details" aria-labelledby="order">
      <ToTop key={number} />
      <span className="xl:hidden">
        <TextLink href={back}>{t('admin.orders.back')}</TextLink>
      </span>
      <div className="wrap-anywhere">
        <h1 id="order">{t('order.number', { number })}</h1>
        <p>
          <bdi>{contactName}</bdi>
        </p>
        <p className="flex flex-wrap gap-x-6">
          <PhoneLink phone={contactPhone} />
          <a
            href={`https://wa.me/${contactPhone.replace('+', '')}`}
            target="_blank"
            rel="noreferrer"
            className="text-link"
          >
            {t('common.footer.whatsapp')}
          </a>
        </p>
        <p className="mt-2 font-medium first-letter:uppercase">
          {whenText(t, locale, { from: dueFrom, until: dueUntil }, now)}{' '}
          {isLate && !isOver(status) && <b className="text-danger">{t('admin.orders.late')}</b>}
        </p>
        <Status status={status} isPickup={isPickup} />
      </div>
      {(next === 'PREPARING' || next === 'OUT_FOR_DELIVERY' || next === 'DELIVERED') && (
        <NextStep key={status} order={shown} to={next} isPickup={isPickup} />
      )}
      <ToMake order={order} />
      <Place order={order} />
      <Money order={order} />
      {refunds.map(({ id, amountFils }) => (
        <GiveBack key={id} id={id} fils={amountFils} />
      ))}
      <div className="grid gap-2.5">
        <ChangeStatus
          key={`change ${status}`}
          order={shown}
          isPickup={isPickup}
          choices={choices}
          {...times}
          now={now}
        />
        {!isOver(status) && (
          <EditDetails
            key={number}
            order={{ id, number, updatedAt: order.updatedAt }}
            draft={draftOf(order)}
            // Its own branch too, when that one takes no new orders any more
            branches={[...branches, ...(order.branch && !order.branch.isActive ? [order.branch] : [])].map(
              (branch) => ({
                id: branch.id,
                name: nameIn(locale, branch, ''),
              }),
            )}
            {...times}
            now={now}
          />
        )}
      </div>
      <Fold
        title={t('admin.one.totals')}
        hint={t(
          paymentMethod === 'CARD' ? 'checkout.how.card' : isPickup ? 'checkout.how.cashPickup' : 'checkout.how.cash',
        )}
      >
        <Amounts order={order} />
        <p className="mt-3">
          <bdi dir="ltr" className="break-all">
            {contactEmail}
          </bdi>
        </p>
      </Fold>
      <AddNote id={id} />
      <div className="grid gap-3">
        <h2>{t('admin.one.history')}</h2>
        <History order={order} />
      </div>
    </section>
  );
}

/** What the driver or the branch has to collect. */
async function Money({ order: { totalFils, status, paymentMethod, paymentStatus } }: { order: TeamOrder }) {
  const t = await getTranslations('admin');
  if (totalFils === 0 || status === 'CANCELLED' || status === 'AWAITING_PAYMENT') return null;
  if (paymentStatus === 'PAID') return <p>{t(paymentMethod === 'CARD' ? 'one.paid' : 'log.paid')}</p>;
  return (
    <div className="font-medium text-xl">
      <Row label={t('one.collect')}>
        <Price fils={totalFils} />
      </Row>
    </div>
  );
}

/** Every other status, and what it brings with it (BR-15). Nobody sets an order to waiting for its payment by hand. */
function choicesOf(order: TeamOrder, isLate: boolean): Choice[] {
  return Object.values(OrderStatus)
    .filter((to) => to !== order.status && to !== 'AWAITING_PAYMENT')
    .map((to) => {
      const { stock, becomesCash, needsNewTime } = effectsOf({ ...order, isLate }, to);
      const isPaid = order.paymentMethod === 'CARD' && order.paymentStatus === 'PAID';
      const hints: Choice['hints'] = [];
      if (becomesCash) hints.push('unpaid');
      if (stock === 'TAKE') hints.push('back');
      if (stock === 'GIVE_BACK') hints.push(isPaid ? 'cancelPaid' : 'cancel');
      return { to, hints, needsNewTime };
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
async function timesFor({ dueFrom, windowId, branchId }: TeamOrder, now: Date) {
  const { delivery, pickup } = await getTimes(now);
  const { days: all } = (branchId && pickup) || delivery;
  const days = all
    .map((day) => ({ ...day, windows: day.windows.filter(({ until }) => until > now) }))
    .filter(({ windows }) => windows.length > 0);
  const present = days.find(({ day }) => day === dubaiDay(dueFrom));
  const window = present?.windows.find(({ id }) => id === windowId);
  const earliest = days[0]?.windows[0];
  const first: When | null =
    present && window
      ? { day: present.day, windowId: window.id }
      : days[0] && earliest
        ? { day: days[0].day, windowId: earliest.id }
        : null;
  return { days, first };
}
