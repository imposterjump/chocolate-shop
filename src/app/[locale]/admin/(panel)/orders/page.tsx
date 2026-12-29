import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Find } from '@/components/admin/find';
import { Arrivals, Sound } from '@/components/admin/orders/arrivals';
import { OrderList } from '@/components/admin/orders/list';
import { readWhere } from '@/lib/order-desk';
import { getNewNumbers } from '@/server/queries/order-desk';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('orders') };
}

/** The next thing to do (PAGES 4.3). */
export default async function OrdersPage({ searchParams }: PageProps<'/[locale]/admin/orders'>) {
  await requireRole('staff');
  const [t, numbers, params] = await Promise.all([getTranslations('admin'), getNewNumbers(), searchParams]);
  const where = readWhere(params);
  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1>{t('nav.orders')}</h1>
        <Sound />
        <Find path="/admin/orders" q={where.q} />
      </div>
      <OrderList where={where} />
      <Arrivals numbers={numbers} />
    </div>
  );
}
