import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Export } from '@/components/admin/export';
import { StockForm, type StockNote } from '@/components/admin/stock/form';
import { Empty } from '@/components/ui/empty';
import { nameIn } from '@/lib/item';
import { listStock } from '@/server/queries/items';
import { isRare } from '@/server/rules/shop';
import { may, requireRole } from '@/server/session';

const noteOf = (item: { isVisible: boolean; stock: number; lowStockAt: number }): StockNote | undefined => {
  if (!item.isVisible) return 'items.hidden';
  if (item.stock === 0) return 'soldOut';
  return isRare(item) ? 'low' : undefined;
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('stock') };
}

export default async function StockPage() {
  const user = await requireRole('staff');
  const [t, locale, items] = await Promise.all([getTranslations('admin'), getLocale(), listStock()]);
  const rows = items.map((item) => ({
    id: item.id,
    name: nameIn(locale, item, t('edit.new')),
    photo: item.images[0],
    stock: item.stock,
    note: noteOf(item),
  }));
  if (rows.length > 0) return <StockForm rows={rows}>{may(user, 'owner') && <Export what="stock" />}</StockForm>;
  return (
    <div className="sheet">
      <h1>{t('nav.stock')}</h1>
      <Empty title={t('stock.empty')} />
    </div>
  );
}
