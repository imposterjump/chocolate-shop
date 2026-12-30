import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { OrderStatus } from '@/generated/prisma/enums';
import { clientTexts } from '@/i18n/client-texts';
import type { FullOrder } from '@/server/queries/orders';
import { getSettings } from '@/server/queries/settings';
import { Contact } from '../contact';
import { Cancel } from './cancel';

const canCancel = (status: OrderStatus) => status === 'NEW' || status === 'AWAITING_PAYMENT';
/** "Need to change something?" as long as the customer can cancel, afterwards "Do you have a question?". */
export const helpTitle = (status: OrderStatus) => (canCancel(status) ? 'order.change.title' : 'order.question.title');

/** Below the order, and a link under its status leads here (FR-ORD-05). */
export async function Help({ order }: { order: FullOrder }) {
  const [t, { phone }] = await Promise.all([getTranslations(), getSettings()]);
  const isPossible = canCancel(order.status);
  return (
    <section id="help" className="scroll-mt-(--head)">
      <h2 className="display">{t(helpTitle(order.status))}</h2>
      {isPossible && <p>{t('order.change.text')}</p>}
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <Contact className="text-link" />
        <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'order')}>
          <Cancel token={order.token} isPossible={isPossible} isPaid={order.paymentStatus === 'PAID'} phone={phone} />
        </NextIntlClientProvider>
      </div>
    </section>
  );
}
