import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Desk } from '@/components/admin/orders/desk';
import { Slip } from '@/components/admin/orders/slip';
import { readWhere } from '@/lib/order-desk';
import { getOrderForTeam } from '@/server/queries/order-desk';
import { requireRole } from '@/server/session';

type Props = PageProps<'/[locale]/admin/orders/[number]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, { number }] = await Promise.all([getTranslations('order'), params]);
  return { title: t('number', { number }) };
}

/** One order, on a wide screen beside the list it was opened from. */
export default async function OrderPage({ params, searchParams }: Props) {
  const { role } = await requireRole('staff');
  const { number } = await params;
  const order = /^\d{1,9}$/.test(number) ? await getOrderForTeam(Number(number)) : null;
  if (!order) notFound();
  const query = await searchParams;
  if (query.print) return <Slip order={order} />;
  return <Desk where={readWhere(query)} order={order} isOwner={role === 'owner'} />;
}
