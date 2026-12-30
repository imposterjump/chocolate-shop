import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { Amounts } from '@/components/shop/order/amounts';
import { EmptyCart } from '@/components/shop/order/empty-cart';
import { Goal } from '@/components/shop/order/goal';
import { Help } from '@/components/shop/order/help';
import { Receipt } from '@/components/shop/order/receipt';
import { Save } from '@/components/shop/order/save';
import { State } from '@/components/shop/order/state';
import { PackedLine } from '@/components/shop/packed-line';
import { Refresh } from '@/components/shop/refresh';
import { Piece } from '@/components/stage/piece';
import { Stage } from '@/components/stage/stage';
import { TextLink } from '@/components/ui/link-button';
import { Thumb } from '@/components/ui/thumb';
import { contentsOf } from '@/lib/contents';
import { goalTitle, isOver, stepOf } from '@/lib/status';
import { getOrderByToken } from '@/server/queries/orders';
import { getPhotosOf } from '@/server/queries/whole-order';
import { payWord } from '@/server/rules/news';

const read = cache((token: string) => getOrderByToken(token, new Date()));

type Props = PageProps<'/[locale]/orders/[token]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, order] = await Promise.all([getTranslations('order'), params.then(({ token }) => read(token))]);
  if (!order) notFound();
  // The address holds a secret
  return { title: t('number', { number: order.number }), robots: { index: false }, referrer: 'no-referrer' };
}

/** How an order stands, what is in it and where it goes. Whoever has the link sees it (FR-ORD-01). */
export default async function OrderPage({ params, searchParams }: Props) {
  const [{ token }, { print, error }] = await Promise.all([params, searchParams]);
  const order = await read(token);
  if (!order) notFound();
  const hasReceipt = stepOf(order.status) >= 0; // never for what was cancelled, or is not paid for yet
  if (print && hasReceipt) return <Receipt order={order} />;

  const [t, all, locale, photos] = await Promise.all([
    getTranslations('order'),
    getTranslations(),
    getLocale(),
    getPhotosOf(order),
  ]);
  const [first] = order.items;
  const photo = photos[first?.imageKey ?? ''];
  const { status } = order;
  const pays = payWord(order);
  return (
    <>
      {!isOver(status) && <Refresh />}
      {/* What nobody has paid in time stays in the cart: they may still want it */}
      {status !== 'AWAITING_PAYMENT' && status !== 'CANCELLED' && <EmptyCart token={token} />}
      <Stage ground={first?.product?.ground ?? 'PLAIN'} hasPlaque={first?.product?.hasPlaque ?? false}>
        {first && photo && <Piece photo={photo} alt={contentsOf(first, locale).name} first />}
        <State order={order} />
      </Stage>
      <div className="page ordered">
        <section>
          <h2 className="display">{t('yours')}</h2>
          <ul className="packed">
            {order.items.map((item) => (
              <li key={item.id} className="line">
                <Thumb photo={photos[item.imageKey ?? '']} />
                <PackedLine line={contentsOf(item, locale)} />
              </li>
            ))}
          </ul>
          <Amounts order={order} />
          {hasReceipt && (
            <p className="mt-5">
              <TextLink href={`/orders/${token}?print=1`}>{t('print')}</TextLink>
            </p>
          )}
        </section>
        <div>
          {status !== 'CANCELLED' && (
            <section>
              <h2 className="display">{all(goalTitle(order.branchId !== null, status === 'DELIVERED'))}</h2>
              <Goal order={order} hasMap />
              {pays && <p className="text-muted">{t(`pay.${pays}`)}</p>}
            </section>
          )}
          <Help order={order} />
          {hasReceipt && <Save token={token} isBack={error !== undefined} />}
        </div>
      </div>
    </>
  );
}
