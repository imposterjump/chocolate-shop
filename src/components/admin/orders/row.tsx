import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/price';
import { Thumb } from '@/components/ui/thumb';
import { Link } from '@/i18n/navigation';
import { nameIn } from '@/lib/item';
import type { PhotoInfo } from '@/lib/photo';
import { isLate, wordFor } from '@/lib/status';
import { momentText, shortWhen } from '@/lib/when';
import { apart, listWords } from '@/lib/words';
import type { OrderRow } from '@/server/queries/order-desk';
import { fold } from '@/server/rules/search';
import { Status } from './status';

type Props = { order: OrderRow; photos: Record<string, PhotoInfo>; href: string; isOpen: boolean; now: Date };

/** One order in the list. On a phone a block: when and how it stands, what and how much, who, and what has happened when. */
export function Row({ order, photos, href, isOpen, now }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const { number, status, dueFrom, dueUntil, items, branch, emirate, contactName, recipientName, totalFils } = order;
  const { placedAt, deliveredAt, cancelledAt } = order;
  const isPickup = branch !== null;
  const place = isPickup
    ? `${t('checkout.way.pickup')}, ${nameIn(locale, branch, '')}`
    : emirate
      ? t(`common.emirate.${emirate}`)
      : '';
  // A gift goes to somebody else, and theirs is the name at the door
  const isForOther = !isPickup && recipientName !== null && fold(recipientName) !== fold(contactName);
  const goal = isForOther ? listWords([t('admin.orders.for', { name: apart(recipientName) }), place], locale) : place;
  const moment = (at: Date) => momentText(t, locale, at, now, 'short');
  return (
    <tr id={`order-${number}`} data-open={isOpen || undefined}>
      <td>
        <Link
          href={href}
          scroll={false}
          aria-current={isOpen || undefined}
          className="inline-block first-letter:uppercase"
        >
          {shortWhen(t, locale, { from: dueFrom, until: dueUntil }, now)}
          <span className="sr-only">{`, ${t('order.number', { number })}`}</span>
        </Link>{' '}
        {isLate(order, now) && <b className="text-danger">{t('admin.orders.late')}</b>}
      </td>
      <td>
        {items.map((item) => (
          <span key={item.id} className="flex items-center gap-2.5">
            <Thumb photo={photos[item.imageKey ?? '']} />
            {`${item.quantity} × ${nameIn(locale, item, '')}`}
          </span>
        ))}
      </td>
      <td>
        <bdi dir="ltr">{number}</bdi> <span className="wrap-anywhere">{apart(contactName)}</span>{' '}
        <small className="text-muted text-sm @min-[43.75rem]/page:block">{goal}</small>
      </td>
      <td data-label={t('admin.orders.placed')} className="first-letter:uppercase">
        {moment(placedAt)}
      </td>
      {deliveredAt ? (
        <td data-label={t(`admin.status.${wordFor('DELIVERED', isPickup)}`)} className="first-letter:uppercase">
          {moment(deliveredAt)}
        </td>
      ) : (
        <td />
      )}
      <td>
        <Price fils={totalFils} />
      </td>
      <td>
        <Status status={status} isPickup={isPickup} />
        {cancelledAt && (
          <small className="text-muted block text-sm first-letter:uppercase">{moment(cancelledAt)}</small>
        )}
      </td>
    </tr>
  );
}
