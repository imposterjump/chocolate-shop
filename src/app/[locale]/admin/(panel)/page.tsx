import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { requireRole } from '@/server/session';

/** Where somebody begins after signing in. For the owner this becomes the dashboard (P5A-02). */
export default async function BeginPage() {
  const { role } = await requireRole('staff');
  redirect({ href: role === 'owner' ? '/admin/items' : '/admin/stock', locale: await getLocale() });
}
