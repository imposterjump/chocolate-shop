import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { LinkButton } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { dubaiDay, dubaiMinute, showClock, showDay } from '@/lib/dates';
import { STEPS, stepOf, wordFor } from '@/lib/status';
import { whenText } from '@/lib/when';
import { firstName } from '@/lib/words';
import type { FullOrder } from '@/server/queries/orders';
import { newsOf } from '@/server/rules/news';
import { Contact } from './contact';
import { Finish } from './finish';

/** The slab: how the order stands, in words and as four steps, and the one thing there is to do now. */
export async function State({ order }: { order: FullOrder }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const now = new Date();
  const { status, dueFrom, dueUntil, paymentExpiresAt } = order;
  const isPickup = order.branchId !== null;
  const at = stepOf(status);
  const news = newsOf(order, now);
  const when = whenText(t, locale, { from: dueFrom, until: dueUntil }, now);
  const say = () => {
    switch (news) {
      case 'thanks':
        return t(isPickup ? 'order.thanksTextPickup' : 'order.thanksText', { when });
      case 'arrives':
        return t(isPickup ? 'order.arrivesPickup' : 'order.arrives', { when });
      case 'timeChanged':
        return t(isPickup ? 'order.timeChangedPickup' : 'order.timeChanged', { when });
      case 'delivered': {
        const date = showDay(dubaiDay(order.deliveredAt ?? now), locale, now);
        return t(isPickup ? 'order.deliveredPickup' : 'order.delivered', { date });
      }
      case 'finishUntil':
        return t('order.finishUntil', { time: showClock(dubaiMinute(paymentExpiresAt ?? now), locale) });
      case 'over':
        return t('checkout.pay.over');
      case null:
        return null;
      default:
        return t(`order.${news}`);
    }
  };
  const words = say();
  return (
    <div className="slab slab-side">
      <div role="status">
        <p>{t('order.number', { number: order.number })}</p>
        <h1 className="display wrap-anywhere mt-1.5 [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">
          {news === 'thanks'
            ? t('order.thanks', { name: firstName(order.contactName) })
            : t(`order.status.${wordFor(status, isPickup)}`)}
        </h1>
        {words && <p className="mt-2 max-w-[36ch] md:mt-3.5">{words}</p>}
      </div>
      {at >= 0 && (
        <ol className="steps">
          {STEPS.map((step, n) => (
            <li key={step} data-done={n <= at || undefined} aria-current={n === at ? 'step' : undefined}>
              {t(`order.step.${wordFor(step, isPickup)}`)}
            </li>
          ))}
        </ol>
      )}
      {news === 'late' && (
        <div className="mt-5">
          <Contact hasCall />
        </div>
      )}
      {news === 'over' && (
        <div className="mt-5 grid">
          <LinkButton href="/cart">{t('checkout.back')}</LinkButton>
        </div>
      )}
      {news === 'finishUntil' && (
        <div className="mt-5 grid">
          <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'order')}>
            <Finish token={order.token} />
          </NextIntlClientProvider>
        </div>
      )}
    </div>
  );
}
