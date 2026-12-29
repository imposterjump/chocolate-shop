import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { GiveCode } from '@/components/admin/clients/give-code';
import { Status } from '@/components/admin/orders/status';
import { Pager } from '@/components/admin/pager';
import { Reach } from '@/components/admin/reach';
import { Table } from '@/components/admin/table';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { sayCode } from '@/lib/code';
import { sayItems } from '@/lib/contents';
import { dubaiDay, showDay } from '@/lib/dates';
import { PAGE_SIZE } from '@/lib/limits';
import { readWhere, sayWhere } from '@/lib/order-desk';
import { getClient, listCodesToGive } from '@/server/queries/clients';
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
      <p>
        <TextLink href="/admin/clients">{t('admin.clients.back')}</TextLink>
      </p>
      <div className="wrap-anywhere">
        <h1>
          <bdi>{name}</bdi>
        </h1>
        <p className="text-muted">{t(userId ? 'admin.clients.signedIn' : 'admin.clients.guest')}</p>
        {phone && <Reach phone={phone} />}
        <p>
          <a href={`mailto:${email}`} className="text-link">
            <bdi dir="ltr">{email}</bdi>
          </a>
        </p>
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
          pages={Math.ceil(_count.orders / PAGE_SIZE)}
          hrefOf={(page) => `/admin/clients/${id}${sayWhere({ page })}`}
        />
      </section>
      <section>
        <h2>{t('admin.clients.codes')}</h2>
        <ul>
          {codes.map(({ discountCode }) => (
            <li key={discountCode.id} className="border-line border-b py-3">
              <bdi dir="ltr" className="font-medium">
                {discountCode.code}
              </bdi>
              <small className="block text-muted text-sm">{sayCode(t, locale, discountCode)}</small>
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
