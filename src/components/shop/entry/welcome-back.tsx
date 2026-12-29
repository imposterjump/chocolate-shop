import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { clientTexts } from '@/i18n/client-texts';
import { sayItems } from '@/lib/contents';
import { firstName } from '@/lib/words';
import type { getLastOrder } from '@/server/queries/orders';
import { Again } from '../again';
import { Greeted } from './greeted';

type Props = {
  order: NonNullable<Awaited<ReturnType<typeof getLastOrder>>>;
  /** Whoever is signed in. Without it this browser knows the order as the last one of a guest */
  user?: { name: string };
};

/** What somebody had last time, one tap away from having it again (FR-HOM-08). */
export async function WelcomeBack({ order, user }: Props) {
  const [t, locale] = await Promise.all([getTranslations('home.back'), getLocale()]);
  return (
    <div className="slab slab-side">
      <h2 className="display wrap-anywhere [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">
        {t('title', { name: firstName(user?.name || order.contactName) })}
      </h2>
      <p className="mt-2 max-w-[36ch] md:mt-3.5">{t('text', { items: sayItems(order.items, locale) })}</p>
      <div className="mt-5 md:mt-7">
        <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'home', 'item', 'cart')}>
          <Again id={user && order.id} isMain />
        </NextIntlClientProvider>
      </div>
      <Greeted />
    </div>
  );
}
