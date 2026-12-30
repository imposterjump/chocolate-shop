import { getLocale, getTranslations } from 'next-intl/server';
import { TextLink } from '@/components/ui/link-button';
import { Emirate } from '@/generated/prisma/enums';
import { nameIn } from '@/lib/item';
import { type By, DATES, type DateName, isPart, SORTS, sayWhere, usualSort, type Where } from '@/lib/order-desk';
import { headings } from '@/lib/sorting';
import { apart, capital, listWords } from '@/lib/words';
import { getAllBranches, getClientName, listOrders } from '@/server/queries/order-desk';
import { Choice, Find } from '../find';
import { Pager } from '../pager';
import { Table } from '../table';
import { Filter } from './filter';
import { Row } from './row';
import { Tabs } from './tabs';

/** Search, what else narrows the orders down, the tabs, and the orders. What is next stands on top (FR-AOR-01). */
export async function OrderList({ where, open }: { where: Where; open?: number }) {
  const now = new Date();
  const { tab, q, client, date, place } = where;
  const [t, locale, branches, whose, { orders, photos, count, page, pages }] = await Promise.all([
    getTranslations(),
    getLocale(),
    getAllBranches(),
    client ? getClientName(client) : null, // an order may say another one, and the next one a third
    listOrders(where, now),
  ]);
  const usual = usualSort(where);
  const sort = where.sort ?? usual;

  const headingOf = headings(sort, usual, (sort) => `/admin/orders${sayWhere({ ...where, sort, page: 1 })}`);
  const heading = (by: By) => headingOf(by, t(`admin.orders.${by}`));
  const word = (name: 'make' | 'order' | 'status') => t(`admin.orders.${name}`);
  const columns = [
    heading('due'),
    word('make'),
    word('order'),
    heading('placed'),
    heading('delivered'),
    heading('total'),
    word('status'),
  ];

  let what = t('admin.orders.count', { count });
  if (q) what = t('admin.orders.countFor', { count, query: apart(q) });
  if (whose) what = t('admin.orders.ofClient', { count, name: apart(whose.name) });
  const none = isPart(where) ? t('admin.orders.noneFit') : t('admin.orders.empty');
  const said = count > 0 ? listWords([what, t(`admin.sort.${sort}`)], locale) : none;
  const all =
    q && (tab || date || place) ? (
      <TextLink href={`/admin/orders${sayWhere({ q })}`}>{t('admin.orders.searchAll')}</TextLink>
    ) : (
      isPart(where) && <TextLink href="/admin/orders">{t('admin.showAll')}</TextLink>
    );
  const hasRows = count > 0;
  return (
    <div className="orders">
      <Find path="/admin/orders" q={q} hint={t('admin.orders.search')} within={{ tab, client }}>
        <Filter
          isFiltered={Boolean(date || place || where.sort)}
          line={
            <>
              <span role="status" className={isPart(where) ? 'basis-full wrap-anywhere' : ''}>
                {hasRows && said}
              </span>
              {hasRows && all}
            </>
          }
        >
          <Choice
            name="date"
            label={t('admin.orders.date')}
            value={date}
            options={[
              ['', t('admin.orders.anyTime')],
              ...(Object.keys(DATES) as DateName[]).map((one) => [one, t(`admin.orders.dates.${one}`)] as const),
            ]}
          />
          <Choice
            name="place"
            label={t('admin.orders.place')}
            value={place}
            options={[
              ['', t('admin.orders.everywhere')],
              ...Object.values(Emirate).map((one) => [one, t(`common.emirate.${one}`)] as const),
              ...branches.map((one) => [one.id, `${t('checkout.way.pickup')}, ${nameIn(locale, one, '')}`] as const),
            ]}
          />
          {/* Wide screens have headings for it */}
          <div className="contents @min-[43.75rem]/page:hidden">
            <Choice
              name="sort"
              label={t('admin.sort.by')}
              value={where.sort}
              options={SORTS.map((one) => [one === usual ? '' : one, capital(t(`admin.sort.${one}`))] as const)}
            />
          </div>
        </Filter>
      </Find>
      <Tabs where={where} />
      {/* On a phone it stands above, beside "Sort and filter" */}
      <p
        className={`${hasRows ? '@max-[43.75rem]/page:hidden' : ''} ${isPart(where) || !hasRows ? 'mt-4 flex flex-wrap items-baseline gap-x-5' : 'sr-only'}`}
      >
        <span role="status" className="wrap-anywhere">
          {said}
        </span>
        {all}
      </p>
      {hasRows && (
        <Table columns={columns}>
          {orders.map((order) => (
            <Row
              key={order.id}
              order={order}
              photos={photos}
              href={`/admin/orders/${order.number}${sayWhere(where)}`}
              isOpen={order.number === open}
              now={now}
            />
          ))}
        </Table>
      )}
      <Pager page={page} pages={pages} hrefOf={(page) => `/admin/orders${sayWhere({ ...where, page })}`} />
    </div>
  );
}
