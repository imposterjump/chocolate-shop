import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Export } from '@/components/admin/export';
import { Choice, Find } from '@/components/admin/find';
import { Pager } from '@/components/admin/pager';
import { Table } from '@/components/admin/table';
import { Empty } from '@/components/ui/empty';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { dubaiDay, showDay } from '@/lib/dates';
import { readWhere, sayWhere } from '@/lib/order-desk';
import { showPhone } from '@/lib/phone';
import { headings } from '@/lib/sorting';
import { apart, capital } from '@/lib/words';
import { CLIENT_SORTS, countClients, listClients } from '@/server/queries/clients';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('clients') };
}

const USUAL = 'last';

/** Everybody who has ordered or signed in, whoever ordered last on top unless somebody sorts them (FR-ACL-01). */
export default async function ClientsPage({ searchParams }: PageProps<'/[locale]/admin/clients'>) {
  await requireRole('owner');
  const now = new Date();
  const params = await searchParams;
  const { page, q } = readWhere(params);
  const sort = CLIENT_SORTS.find((one) => one === params.sort) ?? USUAL;
  const [t, locale, count, found] = await Promise.all([
    getTranslations('admin'),
    getLocale(),
    countClients(now, 30),
    listClients({ page, q, sort }),
  ]);
  const said = sort === USUAL ? undefined : sort;
  const query = apart(q);
  const heading = headings(sort, USUAL, (sort) => `/admin/clients${sayWhere({ q, sort })}`);
  const [orders, spent, last] = [t('clients.orders'), t('clients.spent'), t('clients.last')];
  const columns = [
    t('clients.client'),
    t('clients.contact'),
    heading('orders', orders),
    heading('spent', spent),
    heading('last', last),
  ];
  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1>{t('nav.clients')}</h1>
        {count.all > 0 && (
          <>
            <Export what="clients" />
            <p className="basis-full text-muted">{t('clients.sentence', { count: count.all, fresh: count.fresh })}</p>
          </>
        )}
      </div>
      {count.all === 0 ? (
        <Empty title={t('clients.empty')} />
      ) : (
        <>
          <div className="max-w-[560px]">
            <Find path="/admin/clients" q={q} hint={t('clients.search')}>
              {/* Wide screens have headings for it */}
              <div className="grid @min-[43.75rem]/page:hidden">
                <Choice
                  name="sort"
                  label={t('sort.by')}
                  value={said}
                  options={CLIENT_SORTS.map((one) => [one === USUAL ? '' : one, capital(t(`sort.${one}`))] as const)}
                />
              </div>
            </Find>
            {/* Always there: what comes together with its words, a screen reader does not say */}
            <p className={`flex flex-wrap items-baseline gap-x-5 ${q ? 'mt-4' : ''}`}>
              <span role="status" className="wrap-anywhere">
                {q && (found.count > 0 ? t('clients.found', { count: found.count, query }) : t('none', { query }))}
              </span>
              {q && <TextLink href="/admin/clients">{t('showAll')}</TextLink>}
            </p>
          </div>
          {found.clients.length > 0 && (
            <Table columns={columns}>
              {found.clients.map(({ id, name, email, phone, orders: number, spentFils, lastOrder }) => (
                <tr key={id}>
                  <td className="wrap-anywhere">
                    <Link href={`/admin/clients/${id}`}>
                      <bdi>{name}</bdi>
                    </Link>
                  </td>
                  <td className="wrap-anywhere">
                    {phone && <bdi dir="ltr">{showPhone(phone)}</bdi>}
                    <small className="text-muted block text-sm">
                      <bdi dir="ltr">{email}</bdi>
                    </small>
                  </td>
                  <td data-label={orders}>{number}</td>
                  {spentFils > 0 ? (
                    <td data-label={spent}>
                      <Price fils={spentFils} />
                    </td>
                  ) : (
                    <td />
                  )}
                  {lastOrder ? <td data-label={last}>{showDay(dubaiDay(lastOrder), locale, now)}</td> : <td />}
                </tr>
              ))}
            </Table>
          )}
          <Pager
            page={found.page}
            pages={found.pages}
            hrefOf={(page) => `/admin/clients${sayWhere({ q, sort: said, page })}`}
          />
        </>
      )}
    </div>
  );
}
