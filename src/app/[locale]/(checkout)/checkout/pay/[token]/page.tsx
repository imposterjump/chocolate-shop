import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';
import { Pay } from '@/components/shop/pay';
import { clientTexts } from '@/i18n/client-texts';
import { redirect } from '@/i18n/navigation';
import { dubaiMinute, showClock } from '@/lib/dates';
import { isDemo } from '@/server/payments/provider';
import { getOrderByToken } from '@/server/queries/orders';
import { getSettings, getShopName } from '@/server/queries/settings';
import { paymentStep } from '@/server/rules/news';

export async function generateMetadata(): Promise<Metadata> {
  const [t, shop] = await Promise.all([getTranslations('checkout.pay'), getShopName()]);
  // The address holds a secret
  return { title: `${t('title')} · ${shop}`, robots: { index: false }, referrer: 'no-referrer' };
}

/** Stands in for the page of a gateway, until there is a real one. */
export default async function PayPage({ params }: PageProps<'/[locale]/checkout/pay/[token]'>) {
  const now = new Date();
  const { token } = await params;
  const [t, locale, order, { phone }] = await Promise.all([
    getTranslations('checkout'),
    getLocale(),
    getOrderByToken(token, now),
    getSettings(),
  ]);
  if (!order) notFound();
  const step = paymentStep(order);
  if (!isDemo || step === 'DONE') return redirect({ href: `/orders/${token}`, locale });
  const until = order.paymentExpiresAt ?? now;

  return (
    <>
      <Header back={{ href: '/checkout', text: t('pay.change') }} />
      <main id="content" className="pay">
        <p className="demo">{t('pay.demo')}</p>
        <h1 className="display">{t('pay.title')}</h1>
        <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'checkout')}>
          <Pay
            token={token}
            start={step}
            totalFils={order.totalFils}
            name={order.contactName}
            held={t('pay.held', { number: order.number, time: showClock(dubaiMinute(until), locale) })}
            leftMs={until.getTime() - now.getTime()}
            phone={phone}
          />
        </NextIntlClientProvider>
      </main>
      <Footer isShort />
    </>
  );
}
