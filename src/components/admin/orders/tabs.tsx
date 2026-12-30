import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { sayWhere, TABS, type Tab, type Where } from '@/lib/order-desk';
import { isOver } from '@/lib/status';
import { countOrders } from '@/server/queries/order-desk';

/** All, and one for each status. How many there are is only said of what is still to do, and never of a part of the list. */
export async function Tabs({ where }: { where: Where }) {
  const { tab: here, q, client } = where;
  const [t, counts] = await Promise.all([getTranslations('admin'), countOrders()]);
  const words = {
    new: t('status.NEW'),
    preparing: t('status.PREPARING'),
    out: t('orders.out'),
    done: t('orders.done'),
    cancelled: t('status.CANCELLED'),
  };
  const tabs = Object.entries(TABS) as [Tab, (typeof TABS)[Tab]][];
  return (
    <nav aria-label={t('nav.orders')} className="tabs">
      <Link
        href={`/admin/orders${sayWhere({ ...where, tab: undefined, page: 1 })}`}
        aria-current={here ? undefined : 'page'}
      >
        {t('orders.all')}
      </Link>
      {tabs.map(([tab, status]) => {
        const isSaid = !isOver(status) && !q && !client;
        const count = isSaid ? (counts.find((one) => one.status === status)?._count ?? 0) : 0;
        return (
          <Link
            key={tab}
            href={`/admin/orders${sayWhere({ ...where, tab, page: 1 })}`}
            aria-current={here === tab ? 'page' : undefined}
          >
            {words[tab]}
            {count > 0 && <b>{count}</b>}
          </Link>
        );
      })}
    </nav>
  );
}
