import { getLocale, getTranslations } from 'next-intl/server';
import { dubaiDay, dubaiMinute, showClock, showDay } from '@/lib/dates';
import { whenText } from '@/lib/when';
import type { FullOrder } from '@/server/queries/orders';
import { newsOf } from '@/server/rules/news';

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
      const date = showDay(dubaiDay(order.deliveredAt ?? now), locale, now);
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

/** Beside an order somewhere else. They were thanked on its own page. */
export function shortNews(order: FullOrder, now: Date) {
  const news = newsOf(order, now);
  return newsWords(order, news === 'thanks' ? 'arrives' : news, now);
}
