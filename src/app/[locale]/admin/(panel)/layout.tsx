import type { ReactNode } from 'react';
import { AdminFrame } from '@/components/admin/frame';
import { requireRole } from '@/server/session';

/** Only the frame. Every page below asks for its role itself, see requireRole. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { role, name } = await requireRole('staff');
  return (
    <AdminFrame role={role === 'owner' ? 'owner' : 'staff'} name={name} newOrders={0}>
      {children}
    </AdminFrame>
  );
}
