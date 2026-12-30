import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminFrame } from '@/components/admin/frame';
import { env } from '@/lib/env';
import { Sample } from './sample';

export const metadata: Metadata = { title: 'Frame of the admin' };

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ role?: string; page?: string; orders?: string }>;
};

/** The frame of the admin with sample entries. ?role=staff, ?page=settings marks this page, ?orders=100 */
export default async function AdminSample({ params, searchParams }: Props) {
  if (env.APP_ENV === 'production') notFound();
  const { role, page = 'clients', orders = '2' } = await searchParams;
  return (
    <AdminFrame role={role === 'staff' ? 'staff' : 'owner'} newOrders={+orders} at={`/admin/${page}`}>
      <Sample arabic={(await params).locale === 'ar'} />
    </AdminFrame>
  );
}
