import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { sayWhere, TABS, type Tab } from '@/lib/order-desk';
import { isOver } from '@/lib/status';
import { countOrders } from '@/server/queries/order-desk';

/** All, and one for each status. How many there are is only said of what is still to do. */
export async function Tabs({ tab: here, isSearch }: { tab?: Tab; isSearch: boolean }) {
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
      <Link href="/admin/orders" aria-current={!here && !isSearch ? 'page' : undefined}>
        {t('orders.all')}
      </Link>
      {tabs.map(([tab, status]) => {
        const count = isOver(status) ? 0 : (counts.find((one) => one.status === status)?._count ?? 0);
        return (
          <Link key={tab} href={`/admin/orders${sayWhere({ tab })}`} aria-current={here === tab ? 'page' : undefined}>
            {words[tab]}
            {count > 0 && <b>{count}</b>}
          </Link>
        );
      })}
    </nav>
  );
}
