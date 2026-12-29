import { getLocale, getTranslations } from 'next-intl/server';
import { Price } from '@/components/ui/price';
import { nameIn } from '@/lib/item';
import { sayWhere, type Where } from '@/lib/order-desk';
import { isOver } from '@/lib/status';
import { whenText } from '@/lib/when';
import { listOrders } from '@/server/queries/order-desk';
import { Pager } from '../pager';
import { Table } from '../table';
import { Status } from './status';
import { Tabs } from './tabs';

/** The orders of one tab, or what a search has found. What is still to do stands on top (FR-AOR-01). */
export async function OrderList({ where }: { where: Where }) {
  const now = new Date();
  const [t, locale, { orders, pages }] = await Promise.all([getTranslations(), getLocale(), listOrders(where)]);
  const { tab, page, q } = where;
  const columns = (['due', 'make', 'order', 'total', 'status'] as const).map((name) => t(`admin.orders.${name}`));
  return (
    <div className="orders">
      <Tabs tab={tab} isSearch={q !== ''} />
      {orders.length > 0 ? (
        <Table columns={columns}>
          {orders.map((order) => {
            const { id, number, status, dueFrom, dueUntil, items, branch, emirate, contactName, totalFils } = order;
            const place = branch
              ? `${t('checkout.way.pickup')}, ${nameIn(locale, branch, '')}`
              : emirate && t(`common.emirate.${emirate}`);
            return (
              <tr key={id} id={`order-${number}`}>
                <td>
                  <span className="block first-letter:uppercase">
                    {whenText(t, locale, { from: dueFrom, until: dueUntil }, now)}
                  </span>
                  {!isOver(status) && dueUntil <= now && <b className="text-danger">{t('admin.orders.late')}</b>}
                </td>
                <td>
                  {items.map((item) => (
                    <span key={item.id} className="block">
                      {`${item.quantity} × ${nameIn(locale, item, '')}`}
                    </span>
                  ))}
                </td>
                <td>
                  <bdi dir="ltr">{number}</bdi> <span className="wrap-anywhere">{contactName}</span>
                  <small className="text-muted block text-sm">{place}</small>
                </td>
                <td>
                  <Price fils={totalFils} />
                </td>
                <td>
                  <Status status={status} isPickup={branch !== null} />
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <p className="mt-6">{q ? t('admin.none', { query: q }) : t('admin.orders.empty')}</p>
      )}
      {!q && <Pager page={page} pages={pages} hrefOf={(page) => `/admin/orders${sayWhere({ tab, page })}`} />}
    </div>
  );
}
