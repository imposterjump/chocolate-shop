import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { clientTexts } from '@/i18n/client-texts';
import type { FullOrder } from '@/server/queries/orders';
import { getSettings } from '@/server/queries/settings';
import { Cancel } from './cancel';
import { Contact } from './contact';

/** "Need to change something?" as long as the customer can cancel, afterwards "Do you have a question?" (FR-ORD-05). */
export async function Help({ order }: { order: FullOrder }) {
  const [t, { phone }] = await Promise.all([getTranslations('order'), getSettings()]);
  const canCancel = order.status === 'NEW' || order.status === 'AWAITING_PAYMENT';
  return (
    <section>
      <h2 className="display">{t(canCancel ? 'change.title' : 'question.title')}</h2>
      {canCancel && <p>{t('change.text')}</p>}
      <Contact hasCall={!canCancel}>
        <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'order')}>
          <Cancel token={order.token} isPossible={canCancel} isPaid={order.paymentStatus === 'PAID'} phone={phone} />
        </NextIntlClientProvider>
      </Contact>
    </section>
  );
}
