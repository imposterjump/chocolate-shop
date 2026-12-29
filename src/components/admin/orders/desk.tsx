import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { TextLink } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { sayWhere, type Where } from '@/lib/order-desk';
import { pushKey } from '@/server/notifications/push';
import { getNewNumbers, type TeamOrder } from '@/server/queries/order-desk';
import { may, type User } from '@/server/session';
import { Find } from '../find';
import { Arrivals, Sound } from './arrivals';
import { Details } from './details';
import { OrderList } from './list';
import { Notify } from './notify';

type Props = { where: Where; order?: TeamOrder; user: User };

/** The list, and beside it the order that is open. On a phone, and up to 1280 px, only one of the two. */
export async function Desk({ where, order, user }: Props) {
  const [t, numbers] = await Promise.all([getTranslations('admin'), getNewNumbers()]);
  const Title = order ? 'p' : 'h1'; // the title of the page is then the order
  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'admin', 'order', 'checkout')}>
      <div className="sheet" data-open={order && ''}>
        <div className="sheet-head">
          <Title className="sheet-title">{t('nav.orders')}</Title>
          <TextLink href="/admin/orders/prepare">{t('orders.list')}</TextLink>
          <div className="flex flex-wrap gap-x-3.5 lg:mx-4 lg:gap-x-6">
            <Sound />
            {pushKey && <Notify pushKey={pushKey} userId={user.id} />}
          </div>
          <Find path="/admin/orders" q={where.q} />
        </div>
        <div className="desk">
          <OrderList where={where} open={order?.number} />
          {order && <Details order={order} isOwner={may(user, 'owner')} back={`/admin/orders${sayWhere(where)}`} />}
        </div>
        <Arrivals numbers={numbers} />
      </div>
    </NextIntlClientProvider>
  );
}
