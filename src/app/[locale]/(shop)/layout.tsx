import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('common.nav');
  return (
    <>
      <a href="#content" className="skip">
        {t('skip')}
      </a>
      <Header />
      <main id="content">{children}</main>
      <Footer />
    </>
  );
}
