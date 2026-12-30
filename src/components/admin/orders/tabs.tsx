import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { isPart, sayWhere, TABS, type Tab, type Where } from '@/lib/order-desk';
import { isOver } from '@/lib/status';
import { countOrders } from '@/server/queries/order-desk';
import { TabRow } from '../tab-row';

/**
 * All, and one for each status. How many there are is only said of what is still to do, and never of a part of the list.
 * An order waits for its payment for half an hour at most, so mostly there is none, and no tab for it either.
 */
export async function Tabs({ where }: { where: Where }) {
  const here = where.tab;
  const [t, counts] = await Promise.all([getTranslations('admin'), countOrders()]);
  const words = {
    new: t('status.NEW'),
    preparing: t('status.PREPARING'),
    out: t('orders.out'),
    waiting: t('status.AWAITING_PAYMENT'),
    done: t('orders.done'),
    cancelled: t('status.CANCELLED'),
  };
  const tabs = (Object.keys(TABS) as Tab[])
    .map((tab) => ({ tab, count: counts.find(({ status }) => status === TABS[tab])?._count ?? 0 }))
    .filter(({ tab, count }) => tab !== 'waiting' || tab === here || count > 0);
  return (
    <TabRow label={t('nav.orders')} at={tabs.findIndex(({ tab }) => tab === here) + 1}>
      <Link
        href={`/admin/orders${sayWhere({ ...where, tab: undefined, page: 1 })}`}
        aria-current={here ? undefined : 'page'}
      >
        {t('orders.all')}
      </Link>
      {tabs.map(({ tab, count }) => (
        <Link
          key={tab}
          href={`/admin/orders${sayWhere({ ...where, tab, page: 1 })}`}
          aria-current={here === tab ? 'page' : undefined}
        >
          {words[tab]}
          {count > 0 && !isOver(TABS[tab]) && !isPart(where) && <b>{count}</b>}
        </Link>
      ))}
    </TabRow>
  );
}
