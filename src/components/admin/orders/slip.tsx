import { getLocale, getTranslations } from 'next-intl/server';
import { Print } from '@/components/shop/order/print';
import { TextLink } from '@/components/ui/link-button';
import { dubaiDay, dubaiMinute, showClock, showDay, showWeekday } from '@/lib/dates';
import { showPhone } from '@/lib/phone';
import { listWords } from '@/lib/words';
import type { TeamOrder } from '@/server/queries/order-desk';
import { Collect } from './collect';
import { Place } from './place';
import { ToMake } from './to-make';

/**
 * Goes with the box: black on white, from A6 to A4 (FR-AOR-06). It never says what anything has cost, because it may lie
 * beside a gift. Only what has to be collected stands there.
 */
export async function Slip({ order }: { order: TeamOrder }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const { number, dueFrom, dueUntil, contactName, contactPhone, recipientName } = order;
  const day = dubaiDay(dueFrom); // never "tomorrow": paper is read later
  return (
    <article className="receipt slip">
      <p className="mb-6 flex items-center justify-between gap-6 print:hidden">
        <TextLink href={`/admin/orders/${number}`}>{t('order.number', { number })}</TextLink>
        <Print>{t('admin.one.print')}</Print>
      </p>
      <h1>{t('order.number', { number })}</h1>
      <p>
        <b>{listWords([showWeekday(day, locale), showDay(day, locale, dueFrom)], locale)}</b>
        <br />
        {t('common.when.range', {
          from: showClock(dubaiMinute(dueFrom), locale),
          to: showClock(dubaiMinute(dueUntil), locale),
        })}
      </p>
      {!recipientName && (
        <p>
          <bdi>{contactName}</bdi>
          <br />
          <bdi dir="ltr">{showPhone(contactPhone)}</bdi>
        </p>
      )}
      <Place order={order} />
      <Collect order={order} />
      <ToMake order={order} />
    </article>
  );
}
