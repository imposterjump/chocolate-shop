import { useLocale, useTranslations } from 'next-intl';
import { dubaiDay, dubaiMinute, showClock, showShortDay } from '@/lib/dates';
import { wordFor } from '@/lib/status';
import { subjectOf } from '@/server/notifications/messages';
import type { TeamOrder } from '@/server/queries/order-desk';
import type { Message } from '@/server/rules/messages';

/** What has happened to an order, the newest first, with what the team has noted for itself. */
export function History({ order, now }: { order: TeamOrder; now: Date }) {
  const all = useTranslations();
  const t = useTranslations('admin');
  const locale = useLocale();
  const isPickup = order.branchId !== null;

  const say = ({ type, by, failed, fromStatus, toStatus, message, actor }: TeamOrder['events'][number]) => {
    const who = by === 'CUSTOMER' ? t('log.customer') : (actor?.name ?? t('log.system'));
    if (type === 'NOTE') return t('log.note', { who, text: message ?? '' });
    if (type === 'EDIT') return t('log.edit', { who });
    if (type === 'PAYMENT') {
      if (by === 'TEAM') return t('log.refunded', { who });
      return t(failed ? 'log.payFailed' : 'log.paid');
    }
    if (type === 'NOTIFICATION') {
      const subject = subjectOf(all, message as Message, order, locale, now);
      return t(failed ? 'log.mailFailed' : 'log.mail', { subject });
    }
    if (!toStatus) return null;
    if (!fromStatus) return t('log.placed', { who });
    const nameOf = (status: typeof toStatus) => t(`status.${wordFor(status, isPickup)}`);
    return t('log.status', { who, from: nameOf(fromStatus), to: nameOf(toStatus) });
  };
  return (
    <ol className="grid gap-3">
      {order.events.toReversed().map((event) => {
        const words = say(event);
        const { id, type, message, createdAt } = event;
        return (
          words && (
            <li key={id} className="wrap-anywhere">
              <time dateTime={createdAt.toISOString()} className="text-muted block text-sm">
                {`${showShortDay(dubaiDay(createdAt), locale)}, ${showClock(dubaiMinute(createdAt), locale)}`}
              </time>
              <bdi>{words}</bdi>
              {type === 'STATUS' && message && <bdi className="text-muted block">{message}</bdi>}
            </li>
          )
        );
      })}
    </ol>
  );
}
