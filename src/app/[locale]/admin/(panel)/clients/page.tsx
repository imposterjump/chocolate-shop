import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Export } from '@/components/admin/export';
import { Find } from '@/components/admin/find';
import { Pager } from '@/components/admin/pager';
import { Table } from '@/components/admin/table';
import { Empty } from '@/components/ui/empty';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { dubaiDay, showDay } from '@/lib/dates';
import { readWhere, sayWhere } from '@/lib/order-desk';
import { showPhone } from '@/lib/phone';
import { countClients, listClients } from '@/server/queries/clients';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('clients') };
}

/** Everybody who has ordered or signed in, whoever ordered last on top (FR-ACL-01). */
export default async function ClientsPage({ searchParams }: PageProps<'/[locale]/admin/clients'>) {
  await requireRole('owner');
  const now = new Date();
  const where = readWhere(await searchParams);
  const { page, q } = where;
  const [t, locale, count, clients] = await Promise.all([
    getTranslations('admin'),
    getLocale(),
    countClients(now, 30),
    listClients(where),
  ]);
  const [orders, spent, last] = [t('clients.orders'), t('clients.spent'), t('clients.last')];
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
          <Find path="/admin/clients" q={q} hint={t('clients.search')} />
          {clients.length === 0 && q && <p className="wrap-anywhere">{t('none', { query: q })}</p>}
          {clients.length > 0 && (
            <Table columns={[t('clients.client'), t('clients.contact'), orders, spent, last]}>
              {clients.map(({ id, name, email, phone, orders: number, spentFils, lastOrder }) => (
                <tr key={id}>
                  <td className="wrap-anywhere">
                    <Link href={`/admin/clients/${id}`}>
                      <bdi>{name}</bdi>
                    </Link>
                  </td>
                  <td className="wrap-anywhere">
                    <bdi dir="ltr">{phone ? showPhone(phone) : email}</bdi>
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
          {!q && <Pager page={page} pages={count.pages} hrefOf={(page) => `/admin/clients${sayWhere({ page })}`} />}
        </>
      )}
    </div>
  );
}
