import type { ReactNode } from 'react';
import { AdminFrame } from '@/components/admin/frame';
import { countOrders } from '@/server/queries/order-desk';
import { requireRole } from '@/server/session';

/** Only the frame. Every page below asks for its role itself, see requireRole. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { role, name } = await requireRole('staff');
  const newOrders = (await countOrders()).find(({ status }) => status === 'NEW')?._count ?? 0;
  return (
    <AdminFrame role={role === 'owner' ? 'owner' : 'staff'} name={name} newOrders={newOrders}>
      {children}
    </AdminFrame>
  );
}
