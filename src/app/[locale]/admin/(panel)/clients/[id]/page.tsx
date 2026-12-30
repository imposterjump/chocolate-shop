import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { GiveCode } from '@/components/admin/clients/give-code';
import { TakeCode } from '@/components/admin/clients/take-code';
import { Status } from '@/components/admin/orders/status';
import { Pager } from '@/components/admin/pager';
import { Reach } from '@/components/admin/reach';
import { Table } from '@/components/admin/table';
import { Back } from '@/components/ui/back';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { sayCode } from '@/lib/code';
import { sayItems } from '@/lib/contents';
import { dubaiDay, showDay } from '@/lib/dates';
import { readWhere, sayWhere } from '@/lib/order-desk';
import { getClient, listCodesToGive } from '@/server/queries/clients';
import { pagesOf } from '@/server/queries/order-desk';
import { requireRole } from '@/server/session';

type Props = PageProps<'/[locale]/admin/clients/[id]'>;

async function open({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { page } = readWhere(query);
  const client = await getClient(id, page);
  if (!client) notFound();
  return { client, page };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireRole('owner');
  return { title: (await open(props)).client.name };
}

/** One client: how to reach them, what they ordered, and their codes (FR-ACL-02, 03). */
export default async function ClientPage(props: Props) {
  await requireRole('owner');
  const { client, page } = await open(props);
  const { id, name, email, phone, userId, orders, codes, _count } = client;
  const now = new Date();
  const [t, locale, free] = await Promise.all([getTranslations(), getLocale(), listCodesToGive(id, now)]);
  const columns = [
    t('admin.orders.order'),
    t('admin.clients.boxes'),
    t('admin.orders.total'),
    t('admin.orders.status'),
  ];
  return (
    <div className="sheet">
      <div className="wrap-anywhere">
        <div className="flex items-center gap-4">
          <Back to="/admin/clients" />
          <h1>
            <bdi>{name}</bdi>
          </h1>
        </div>
        <p className="text-muted">{t(userId ? 'admin.clients.signedIn' : 'admin.clients.guest')}</p>
        <Reach phone={phone} email={email} />
      </div>
      <section>
        <h2>{t('admin.clients.orders')}</h2>
        {orders.length > 0 ? (
          <Table columns={columns}>
            {orders.map(({ id, number, placedAt, status, totalFils, branchId, items }) => (
              <tr key={id}>
                <td>
                  <Link href={`/admin/orders/${number}`}>{t('order.number', { number })}</Link>
                  <small className="block text-muted text-sm">{showDay(dubaiDay(placedAt), locale, now)}</small>
                </td>
                <td>{sayItems(items, locale)}</td>
                <td>
                  <Price fils={totalFils} />
                </td>
                <td>
                  <Status status={status} isPickup={branchId !== null} />
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p>{t('admin.clients.noOrders')}</p>
        )}
        <Pager
          page={page}
          pages={pagesOf(_count.orders)}
          hrefOf={(page) => `/admin/clients/${id}${sayWhere({ page })}`}
        />
      </section>
      <section>
        <h2>{t('admin.clients.codes')}</h2>
        <ul className="max-w-[640px]">
          {codes.map(({ discountCode }) => (
            <li key={discountCode.id} className="flex flex-wrap items-center gap-x-5 border-line border-b py-3">
              <div className="flex-[1_1_10rem]">
                <bdi dir="ltr" className="font-medium">
                  {discountCode.code}
                </bdi>
                <small className="block text-muted text-sm">{sayCode(t, locale, discountCode)}</small>
              </div>
              {discountCode._count.orders > 0 ? (
                <span className="text-muted">{t('admin.clients.used')}</span>
              ) : (
                <TakeCode clientId={id} codeId={discountCode.id} code={discountCode.code} />
              )}
            </li>
          ))}
        </ul>
        {free.length > 0 && (
          <GiveCode
            clientId={id}
            codes={free.map((code) => ({ id: code.id, text: `${code.code}: ${sayCode(t, locale, code)}` }))}
          >
            {!userId && <p className="text-muted">{t('admin.clients.guestHint')}</p>}
          </GiveCode>
        )}
      </section>
    </div>
  );
}
