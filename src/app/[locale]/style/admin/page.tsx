import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminFrame } from '@/components/admin/frame';
import { env } from '@/lib/env';
import { Sample } from './sample';

export const metadata: Metadata = { title: 'Frame of the admin' };

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ role?: string; page?: string; name?: string; orders?: string }>;
};

/** The frame of the admin with sample entries. ?role=staff, ?page=settings marks this page, ?name=, ?orders=100 */
export default async function AdminSample({ params, searchParams }: Props) {
  if (env.APP_ENV === 'production') notFound();
  const arabic = (await params).locale === 'ar';
  const { role, page = 'clients', name = arabic ? 'منى' : 'Mona', orders = '2' } = await searchParams;
  return (
    <AdminFrame role={role === 'staff' ? 'staff' : 'owner'} name={name} newOrders={+orders} at={`/admin/${page}`}>
      <Sample arabic={arabic} />
    </AdminFrame>
  );
}
