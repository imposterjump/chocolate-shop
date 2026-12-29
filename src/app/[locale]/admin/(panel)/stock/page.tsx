import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { StockForm } from '@/components/admin/stock/form';
import { Empty } from '@/components/ui/empty';
import { listStock } from '@/server/queries/items';
import { isRare } from '@/server/rules/shop';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('stock') };
}

export default async function StockPage() {
  await requireRole('staff');
  const [t, locale, items] = await Promise.all([getTranslations('admin'), getLocale(), listStock()]);
  const rows = items.map((item) => ({
    id: item.id,
    name: (locale === 'ar' ? item.nameAr : item.nameEn) || t('edit.new'),
    photo: item.images[0],
    stock: item.stock,
    note: item.stock === 0 ? ('soldOut' as const) : isRare(item) ? ('low' as const) : undefined,
  }));
  if (rows.length > 0) return <StockForm rows={rows} />;
  return (
    <div className="sheet">
      <h1>{t('nav.stock')}</h1>
      <Empty title={t('items.empty')} />
    </div>
  );
}
