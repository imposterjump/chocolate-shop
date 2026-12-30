import { getLocale, getTranslations } from 'next-intl/server';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { nameIn } from '@/lib/item';
import { sayWhere, type Where } from '@/lib/order-desk';
import { isOver } from '@/lib/status';
import { whenText } from '@/lib/when';
import { apart } from '@/lib/words';
import { listOrders } from '@/server/queries/order-desk';
import { Pager } from '../pager';
import { Table } from '../table';
import { Status } from './status';
import { Tabs } from './tabs';

/** The orders of one tab, or what a search has found. What is still to do stands on top (FR-AOR-01). */
export async function OrderList({ where, open }: { where: Where; open?: number }) {
  const now = new Date();
  const { page, q, client } = where;
  const [t, locale, { orders, count, pages }] = await Promise.all([getTranslations(), getLocale(), listOrders(where)]);
  const columns = (['due', 'make', 'order', 'total', 'status'] as const).map((name) => t(`admin.orders.${name}`));
  return (
    <div className="orders">
      <Tabs where={where} />
      {client && (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-5">
          {orders[0] && t('admin.orders.ofClient', { count, name: apart(orders[0].contactName) })}
          <TextLink href="/admin/orders">{t('admin.orders.showAll')}</TextLink>
        </p>
      )}
      {orders.length > 0 ? (
        <Table columns={columns}>
          {orders.map((order) => {
            const { id, number, status, dueFrom, dueUntil, items, branch, emirate, contactName, totalFils } = order;
            const place = branch
              ? `${t('checkout.way.pickup')}, ${nameIn(locale, branch, '')}`
              : emirate && t(`common.emirate.${emirate}`);
            return (
              <tr key={id} id={`order-${number}`} data-open={number === open || undefined}>
                <td>
                  <Link
                    href={`/admin/orders/${number}${sayWhere(where)}`}
                    scroll={false}
                    aria-current={number === open || undefined}
                    className="block first-letter:uppercase"
                  >
                    {whenText(t, locale, { from: dueFrom, until: dueUntil }, now)}
                    <span className="sr-only">{`, ${t('order.number', { number })}`}</span>
                  </Link>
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
      <Pager page={page} pages={pages} hrefOf={(page) => `/admin/orders${sayWhere({ ...where, page })}`} />
    </div>
  );
}
