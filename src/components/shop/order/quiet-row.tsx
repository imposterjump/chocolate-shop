import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { TextLink } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { dubaiDay } from '@/lib/dates';
import { wordFor } from '@/lib/status';
import { dayText } from '@/lib/when';
import { getLatest, knownHere } from '@/server/queries/orders';
import { Again } from '../again';

/**
 * On top of the glass of the first page, for whoever has ordered before: the way to their orders, and what is most useful
 * now (FR-HOM-01, 08). Neither number nor name, somebody else may be looking. Wide screens have it in the header.
 */
export async function QuietRow() {
  const now = new Date();
  const known = await knownHere();
  const [t, locale, { next, last }] = await Promise.all([getTranslations(), getLocale(), getLatest(known, now)]);
  if (!next && !last) return null;

  const say = ({ status, branchId, dueFrom, dueUntil }: NonNullable<typeof next>) => {
    const isPickup = branchId !== null;
    if (status === 'AWAITING_PAYMENT') return t('order.status.AWAITING_PAYMENT');
    if (status === 'OUT_FOR_DELIVERY') return t(`order.step.${wordFor(status, isPickup)}`);
    if (dueUntil <= now) return t('order.step.PREPARING'); // never a time that has passed. My orders says more
    const day = dayText(t, locale, dubaiDay(dueFrom), now, 'short'); // it has one line
    return t(isPickup ? 'order.onDayPickup' : 'order.onDay', { day });
  };
  return (
    <div className="mine">
      <TextLink href={known.customerId ? '/account' : '/orders'}>{t('common.nav.orders')}</TextLink>
      {next && <span>{say(next)}</span>}
      {last && (
        <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'item', 'cart')}>
          <Again token={last.token}>{t('home.again')}</Again>
        </NextIntlClientProvider>
      )}
    </div>
  );
}
