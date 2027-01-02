import type { ReactNode } from 'react';
import { AdminFrame } from '@/components/admin/frame';
import { countOrders } from '@/server/queries/order-desk';
import { requireRole } from '@/server/session';

export const metadata = { manifest: '/admin.webmanifest' };

/** Only the frame. Every page below asks for its role itself, see requireRole. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { role } = await requireRole('staff');
  const newOrders = (await countOrders()).find(({ status }) => status === 'NEW')?._count ?? 0;
  return (
    <AdminFrame role={role === 'owner' ? 'owner' : 'staff'} newOrders={newOrders}>
      {children}
    </AdminFrame>
  );
}
