import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { TextLink } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { sayWhere, type Where } from '@/lib/order-desk';
import { getNewNumbers, type TeamOrder } from '@/server/queries/order-desk';
import { Find } from '../find';
import { Arrivals, Sound } from './arrivals';
import { Details } from './details';
import { OrderList } from './list';

type Props = { where: Where; order?: TeamOrder; isOwner: boolean };

/** The list, and beside it the order that is open. On a phone, and up to 1280 px, only one of the two. */
export async function Desk({ where, order, isOwner }: Props) {
  const [t, numbers] = await Promise.all([getTranslations('admin'), getNewNumbers()]);
  const Title = order ? 'p' : 'h1'; // the title of the page is then the order
  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'admin', 'order', 'checkout')}>
      <div className="sheet" data-open={order && ''}>
        <div className="sheet-head">
          <Title className="sheet-title">{t('nav.orders')}</Title>
          <TextLink href="/admin/orders/prepare">{t('orders.list')}</TextLink>
          <Sound />
          <Find path="/admin/orders" q={where.q} />
        </div>
        <div className="desk">
          <OrderList where={where} open={order?.number} />
          {order && <Details order={order} isOwner={isOwner} back={`/admin/orders${sayWhere(where)}`} />}
        </div>
        <Arrivals numbers={numbers} />
      </div>
    </NextIntlClientProvider>
  );
}
