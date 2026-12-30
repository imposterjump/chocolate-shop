import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { sayItems } from '@/lib/contents';
import { dubaiDay, showDay } from '@/lib/dates';
import type { MyOrders } from '@/server/queries/orders';
import { getPhotosOf } from '@/server/queries/whole-order';
import { Again } from '../again';
import { Refresh } from '../refresh';
import { OnTheWay } from './on-the-way';

type Props = Pick<MyOrders, 'running' | 'earlier'> & {
  /** Below the earlier ones */
  children?: ReactNode;
};

/** What is still to come, large, and below it what is over, one line each. The same with and without an account. */
export async function Orders({ running, earlier, children }: Props) {
  const now = new Date();
  const [t, locale, photos] = await Promise.all([
    getTranslations(),
    getLocale(),
    getPhotosOf({ items: running.flatMap(({ items }) => items) }),
  ]);
  return (
    <>
      {running.length > 0 && <Refresh />}
      {running.map((order) => (
        <OnTheWay key={order.id} order={order} photos={photos} />
      ))}
      {earlier.length > 0 && (
        <section>
          <h2 className="display">{t('account.earlier')}</h2>
          <ul className="past">
            {earlier.map(({ id, token, placedAt, status, totalFils, items }) => (
              <li key={id}>
                <small className="text-muted text-sm">
                  {showDay(dubaiDay(placedAt), locale, now)}
                  {status === 'CANCELLED' && ` · ${t('account.cancelled')}`}
                </small>
                <Link href={`/orders/${token}`} className="wrap-anywhere">
                  {sayItems(items, locale)}
                </Link>
                <Price fils={totalFils} />
                <Again token={token}>{t('order.again')}</Again>
              </li>
            ))}
          </ul>
          {children}
        </section>
      )}
    </>
  );
}
