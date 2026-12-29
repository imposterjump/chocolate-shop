import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('items') };
}

/** P2C-03 fills it. */
export default async function ItemsPage() {
  await requireRole('owner');
  const t = await getTranslations('admin.nav');
  return (
    <div className="sheet">
      <h1>{t('items')}</h1>
    </div>
  );
}
