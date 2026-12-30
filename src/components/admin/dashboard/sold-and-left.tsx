import { getLocale, getTranslations } from 'next-intl/server';
import type { CSSProperties } from 'react';
import { Table } from '@/components/admin/table';
import { Price } from '@/components/ui/price';
import { Thumb } from '@/components/ui/thumb';
import { Link } from '@/i18n/navigation';
import { showCount } from '@/lib/digits';
import { nameIn } from '@/lib/item';
import type { getSold, Period } from '@/server/queries/reports';
import { Either } from './either';

type Props = { items: Awaited<ReturnType<typeof getSold>>; period: Period };

/** Every chocolate: a bar for what was sold in this time, and how many are left (FR-ADB-04). */
export async function SoldAndLeft({ items, period }: Props) {
  const [t, locale] = await Promise.all([getTranslations('admin'), getLocale()]);
  if (items.length === 0) return null;
  const rows = items.map((item) => ({ ...item, name: nameIn(locale, item, t('edit.new')) }));
  const most = Math.max(...items.map(({ sold }) => sold));
  return (
    <Either
      className="by-item"
      title={<h2>{t('dash.soldAndLeft')}</h2>}
      picture={
        <ul key={period} className="card-rows">
          {rows.map(({ id, name, sold, stock, lowStockAt, archivedAt, images }) => (
            <li key={id} className="sold">
              <Thumb photo={images[0]} />
              {archivedAt ? (
                <span>{name}</span>
              ) : (
                <Link href={`/admin/items/${id}`} className="covers">
                  {name}
                </Link>
              )}
              <span className={!archivedAt && stock <= lowStockAt ? 'text-warn' : undefined}>
                {archivedAt ? t('dash.removed') : stock > 0 ? t('dash.left', { count: stock }) : t('soldOut')}
              </span>
              <small style={sold > 0 ? ({ '--part': sold / most } as CSSProperties) : undefined}>
                {t('dash.soldCount', { count: sold })}
              </small>
            </li>
          ))}
        </ul>
      }
      table={
        <Table columns={[t('dash.item'), t('dash.sold'), t('dash.inOrders'), t('dash.sales')]} isSmall>
          {rows.map(({ id, name, sold, orders, fils }) => (
            <tr key={id}>
              <td>{name}</td>
              <td>{showCount(sold)}</td>
              <td>{showCount(orders)}</td>
              <td>
                <Price fils={fils} isSum />
              </td>
            </tr>
          ))}
        </Table>
      }
      hint={t('dash.topHint')}
    />
  );
}
