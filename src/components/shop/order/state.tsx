import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { LinkButton } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { Link } from '@/i18n/navigation';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { isOver, STEPS, stepOf, wordFor } from '@/lib/status';
import { firstName } from '@/lib/words';
import { pushKey } from '@/server/notifications/push';
import type { FullOrder } from '@/server/queries/orders';
import { newsOf } from '@/server/rules/news';
import { Again } from '../again';
import { Contact } from '../contact';
import { Finish } from './finish';
import { helpTitle } from './help';
import { newsWords } from './news-words';
import { Notify } from './notify';

/** The slab: how the order stands, in words and as four steps, and the one thing there is to do now. */
export async function State({ order }: { order: FullOrder }) {
  const t = await getTranslations();
  const now = new Date();
  const { status } = order;
  const isPickup = order.branchId !== null;
  const at = stepOf(status);
  const news = newsOf(order, now);
  const words = await newsWords(order, news, now);
  const agent = (await headers()).get('user-agent') ?? '';
  const first = isInAppBrowser(agent) ? null : /iPhone|iPad/.test(agent) ? 'iphone' : 'ask';
  return (
    <div className="slab slab-side">
      <div role="status">
        <p>{t('order.number', { number: order.number })}</p>
        <h1 className="display wrap-anywhere mt-1.5 [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">
          {news === 'thanks'
            ? t('order.thanks', { name: firstName(order.contactName) })
            : t(`order.status.${wordFor(status, isPickup)}`)}
        </h1>
        {words && <p className="wrap-anywhere mt-2 max-w-[36ch] md:mt-3.5">{words}</p>}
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
      {pushKey && (status === 'NEW' || status === 'PREPARING') && news !== 'late' && (
        <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'order')}>
          <Notify token={order.token} number={order.number} pushKey={pushKey} isPickup={isPickup} first={first} />
        </NextIntlClientProvider>
      )}
      {news === 'late' && (
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
          <Contact className="text-link" />
        </div>
      )}
      {news === 'over' && (
        <div className="mt-5 grid">
          <LinkButton href="/cart">{t('checkout.back')}</LinkButton>
        </div>
      )}
      {status === 'DELIVERED' && (
        <div className="mt-5">
          <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'item', 'cart')}>
            <Again token={order.token} isMain>
              {t('order.again')}
            </Again>
          </NextIntlClientProvider>
        </div>
      )}
      {status === 'CANCELLED' && news !== 'over' && (
        <div className="mt-5 grid">
          <LinkButton href="/shop">{t('common.do.seeAll')}</LinkButton>
        </div>
      )}
      {news === 'finishUntil' && (
        <div className="mt-5 grid">
          <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'order')}>
            <Finish token={order.token} />
          </NextIntlClientProvider>
        </div>
      )}
      {!isOver(status) && news !== 'late' && (
        <p className="mt-3">
          {/* In the place of this page: otherwise the arrow would lead to the same order once more */}
          <Link href="#help" replace className="text-link">
            {t(helpTitle(status))}
          </Link>
        </p>
      )}
    </div>
  );
}
