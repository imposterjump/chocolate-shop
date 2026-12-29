import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Checkout } from '@/components/shop/checkout/checkout';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';
import { clientTexts } from '@/i18n/client-texts';
import { takesCards } from '@/server/payments/provider';
import { getBranches, getSettings, getShopName } from '@/server/queries/settings';
import { getTimes } from '@/server/queries/times';

export async function generateMetadata(): Promise<Metadata> {
  const [t, shop] = await Promise.all([getTranslations('checkout'), getShopName()]);
  return { title: `${t('title')} · ${shop}`, robots: { index: false } };
}

export default async function CheckoutPage() {
  const now = new Date();
  const [t, locale, settings, branches, times] = await Promise.all([
    getTranslations(),
    getLocale(),
    getSettings(),
    getBranches(),
    getTimes(now),
  ]);
  const inPageLanguage = (branch: (typeof branches)[number]) =>
    locale === 'ar'
      ? { id: branch.id, name: branch.nameAr, address: branch.addressAr }
      : { id: branch.id, name: branch.nameEn, address: branch.addressEn };

  return (
    <>
      <Header back={{ href: '/cart', text: t('checkout.back') }} />
      <main id="content" className="page">
        <h1 className="display mb-6.5 [--fs:2.3rem] md:mb-10 md:[--fs:clamp(2.5rem,1.6rem+2.2vw,3.7rem)]">
          {t('checkout.title')}
        </h1>
        {settings.acceptingOrders ? (
          <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'item', 'cart', 'checkout')}>
            <Checkout
              now={now}
              {...times}
              hours={{ delivery: settings.deliveryHoursAhead, pickup: settings.pickupHoursAhead }}
              emirates={settings.emirates}
              branches={branches.map(inPageLanguage)}
              hasCard={takesCards}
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
