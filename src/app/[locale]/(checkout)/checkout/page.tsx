import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Checkout } from '@/components/shop/checkout/checkout';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';
import { clientTexts } from '@/i18n/client-texts';
import { Link } from '@/i18n/navigation';
import { takesCards } from '@/server/payments/provider';
import { getCodesOf, getKnown } from '@/server/queries/account';
import { signInWays } from '@/server/queries/providers';
import { getBranches, getSettings, getShopName } from '@/server/queries/settings';
import { getTimes } from '@/server/queries/times';
import { currentUser, isCustomer } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const [t, shop] = await Promise.all([getTranslations('checkout'), getShopName()]);
  return { title: `${t('title')} · ${shop}`, robots: { index: false } };
}

export default async function CheckoutPage() {
  const now = new Date();
  const [t, locale, settings, branches, times, user] = await Promise.all([
    getTranslations(),
    getLocale(),
    getSettings(),
    getBranches(),
    getTimes(now),
    currentUser(),
  ]);
  const canSignIn = !user && signInWays().length > 0;
  const [known, codes] = isCustomer(user)
    ? await Promise.all([getKnown(user.id, { emirates: settings.emirates, branches }), getCodesOf(user.id, now)])
    : [{}, []];
  const inPageLanguage = (branch: (typeof branches)[number]) =>
    locale === 'ar'
      ? { id: branch.id, name: branch.nameAr, address: branch.addressAr }
      : { id: branch.id, name: branch.nameEn, address: branch.addressEn };

  return (
    <>
      <Header back={{ href: '/cart', text: t('checkout.back') }} />
      <main id="content" className="page">
        <div className="mb-6.5 md:mb-10">
          <h1 className="display [--fs:2.3rem] md:[--fs:clamp(2.5rem,1.6rem+2.2vw,3.7rem)]">{t('checkout.title')}</h1>
          {canSignIn && (
            <p className="mt-2">
              {t.rich('checkout.signIn', {
                link: (words) => (
                  <Link href="/sign-in?next=/checkout" className="text-link">
                    {words}
                  </Link>
                ),
              })}
            </p>
          )}
        </div>
        {settings.acceptingOrders ? (
          <NextIntlClientProvider
            messages={await clientTexts('common', 'errors', 'item', 'cart', 'checkout', 'account')}
          >
            <Checkout
              now={now}
              {...times}
              hours={{ delivery: settings.deliveryHoursAhead, pickup: settings.pickupHoursAhead }}
              emirates={settings.emirates}
              branches={branches.map(inPageLanguage)}
              hasCard={takesCards}
              phone={settings.phone}
              known={known}
              codes={codes}
            />
          </NextIntlClientProvider>
        ) : (
          <p className="mb-16 text-lg">{t('errors.ORDERS_PAUSED')}</p>
        )}
      </main>
      <Footer isShort />
    </>
  );
}
