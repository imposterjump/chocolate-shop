import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Find } from '@/components/shop/order/find';
import { TextPage } from '@/components/shop/text-page';
import { TextLink } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { currentUser } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('order.find');
  return { title: t('title') };
}

export default async function Track() {
  const [t, nav, user] = await Promise.all([
    getTranslations('order.find'),
    getTranslations('common.nav'),
    currentUser(),
  ]);
  return (
    <TextPage title={t('title')}>
      <p>{t('text')}</p>
      {user && (
        <p>
          <TextLink href="/account">{nav('orders')}</TextLink>
        </p>
      )}
      <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'checkout', 'order')}>
        <Find />
      </NextIntlClientProvider>
    </TextPage>
  );
}
