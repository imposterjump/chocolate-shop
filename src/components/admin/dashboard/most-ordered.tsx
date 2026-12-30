import { getLocale, getTranslations } from 'next-intl/server';
import { Table } from '@/components/admin/table';
import { Price } from '@/components/ui/price';
import { showCount } from '@/lib/digits';
import { nameIn } from '@/lib/item';
import type { getMostOrdered } from '@/server/queries/reports';

/** Every chocolate and how often it was ordered in this time (FR-ADB-04). */
export async function MostOrdered({ items }: { items: Awaited<ReturnType<typeof getMostOrdered>> }) {
  const [t, locale] = await Promise.all([getTranslations('admin'), getLocale()]);
  if (items.length === 0) return null;
  return (
    <section>
      <h2>{t('dash.top')}</h2>
      <Table columns={[t('dash.item'), t('dash.sold'), t('dash.inOrders'), t('dash.sales')]} isSmall>
        {items.map(({ id, sold, orders, fils, ...item }) => (
          <tr key={id}>
            <td>{nameIn(locale, item, t('edit.new'))}</td>
            <td>{showCount(sold)}</td>
            <td>{showCount(orders)}</td>
            <td>
              <Price fils={fils} isSum />
            </td>
          </tr>
        ))}
      </Table>
      <p className="text-muted mt-3.5 text-[.875rem]">{t('dash.topHint')}</p>
    </section>
  );
}
