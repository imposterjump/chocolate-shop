import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Find } from '@/components/shop/order/find';
import { TextPage } from '@/components/shop/text-page';
import { clientTexts } from '@/i18n/client-texts';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('order.find');
  return { title: t('title') };
}

export default async function Track() {
  const t = await getTranslations('order.find');
  return (
    <TextPage title={t('title')}>
      <p>{t('text')}</p>
      <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'checkout', 'order')}>
        <Find />
      </NextIntlClientProvider>
    </TextPage>
  );
}
