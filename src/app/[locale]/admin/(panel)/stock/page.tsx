import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('stock') };
}

/** P2C-06 fills it. */
export default async function StockPage() {
  await requireRole('staff');
  const t = await getTranslations('admin.nav');
  return (
    <div className="sheet">
      <h1>{t('stock')}</h1>
    </div>
  );
}
