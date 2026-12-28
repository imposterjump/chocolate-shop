import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';
import { getSettings } from '@/server/queries/settings';

/** A page gives only its own name: "The Rose Box" becomes "The Rose Box · LAYL". */
export async function generateMetadata(): Promise<Metadata> {
  const [locale, { nameEn, nameAr }] = await Promise.all([getLocale(), getSettings()]);
  const shop = locale === 'ar' ? nameAr : nameEn;
  return { title: { template: `%s · ${shop}`, default: shop } };
}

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
