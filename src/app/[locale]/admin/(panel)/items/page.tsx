import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Restore } from '@/components/admin/items/restore';
import { Table } from '@/components/admin/table';
import { Empty } from '@/components/ui/empty';
import { Fold } from '@/components/ui/fold';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Thumb } from '@/components/ui/thumb';
import { Link } from '@/i18n/navigation';
import { nameIn } from '@/lib/item';
import { listItems } from '@/server/queries/items';
import { oldPriceOf } from '@/server/rules/shop';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('items') };
}

export default async function ItemsPage() {
  await requireRole('owner');
  const [t, locale, all] = await Promise.all([getTranslations('admin'), getLocale(), listItems()]);
  const items = all.map((item) => ({ ...item, name: nameIn(locale, item, t('edit.new')) }));
  const kept = items.filter((item) => !item.archivedAt);
  const removed = items.filter((item) => item.archivedAt);
  const add = <LinkButton href="/admin/items/new">{t('items.add')}</LinkButton>;
  const columns = [t('items.name'), t('items.price'), t('items.inStock'), t('items.landing')];

  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1>{t('nav.items')}</h1>
        {kept.length > 0 && add}
      </div>
      {kept.length > 0 ? (
        <>
          <p className="text-muted">{t('items.text')}</p>
          <Table columns={columns}>
            {kept.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link href={`/admin/items/${item.id}`}>
                    <Thumb photo={item.images[0]} />
                    <span>
                      {item.name}
                      {!item.isVisible && <small className="text-muted block font-normal">{t('items.hidden')}</small>}
                    </span>
                  </Link>
                </td>
                <td>{item.priceFils > 0 && <Price fils={item.priceFils} was={oldPriceOf(item)} />}</td>
                <td data-label={columns[2]}>{item.stock}</td>
                {item.stagePosition ? (
                  <td data-label={columns[3]}>{t('items.place', { number: item.stagePosition })}</td>
                ) : (
                  <td />
                )}
              </tr>
            ))}
          </Table>
        </>
      ) : (
        <Empty title={t('items.empty')}>{add}</Empty>
      )}
      {removed.length > 0 && (
        <Fold title={t('items.removed')}>
          <ul>
            {removed.map((item) => (
              <li key={item.id} className="flex items-center gap-4 border-line border-t py-2.5">
                <Thumb photo={item.images[0]} />
                <span className="flex-1">{item.name}</span>
                <Restore id={item.id} />
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </div>
  );
}
