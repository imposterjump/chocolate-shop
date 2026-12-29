import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Desk } from '@/components/admin/orders/desk';
import { readWhere } from '@/lib/order-desk';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('orders') };
}

/** The next thing to do (PAGES 4.3). */
export default async function OrdersPage({ searchParams }: PageProps<'/[locale]/admin/orders'>) {
  const { role } = await requireRole('staff');
  return <Desk where={readWhere(await searchParams)} isOwner={role === 'owner'} />;
}
