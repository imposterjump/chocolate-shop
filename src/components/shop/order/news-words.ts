import { getLocale, getTranslations } from 'next-intl/server';
import { dubaiDay, dubaiMinute, showClock } from '@/lib/dates';
import { arrivalDay, whenText } from '@/lib/when';
import type { FullOrder } from '@/server/queries/orders';
import type { newsOf } from '@/server/rules/news';

/** "Arrives tomorrow between 4 pm and 7 pm": the title of an order in a list. */
export async function whenWords({ branchId, dueFrom, dueUntil }: FullOrder, now: Date) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const day = whenText(t, locale, { from: dueFrom, until: dueUntil }, now);
  return t(branchId ? 'order.onDayPickup' : 'order.onDay', { day });
}

/** The one sentence below the state of an order. Null: the state says it all. */
export async function newsWords(order: FullOrder, news: ReturnType<typeof newsOf>, now: Date) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const isPickup = order.branchId !== null;
  const when = whenText(t, locale, { from: order.dueFrom, until: order.dueUntil }, now);
  switch (news) {
    case 'thanks':
      return t(isPickup ? 'order.thanksTextPickup' : 'order.thanksText', { when });
    case 'arrives':
      return t(isPickup ? 'order.arrivesPickup' : 'order.arrives', { when });
    case 'timeChanged':
      return t(isPickup ? 'order.timeChangedPickup' : 'order.timeChanged', { when });
    case 'delivered': {
      const date = arrivalDay(locale, dubaiDay(order.deliveredAt ?? now), now);
      return t(isPickup ? 'order.deliveredPickup' : 'order.delivered', { date });
    }
    case 'finishUntil':
      return t('order.finishUntil', { time: showClock(dubaiMinute(order.paymentExpiresAt ?? now), locale) });
    case 'over':
      return t('checkout.pay.over');
    case null:
      return null;
    default:
      return t(`order.${news}`);
  }
}
