import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';
import { env } from '@/lib/env';
import { getShopName } from '@/server/queries/settings';

/**
 * A page gives only its own name: "The Rose Box" becomes "The Rose Box · LAYL". Its one address for search engines is the
 * one without a question mark. The same page in the other language is named in the answer's header "Link", by next-intl.
 */
export async function generateMetadata(): Promise<Metadata> {
  const shop = await getShopName();
  return {
    metadataBase: new URL(env.APP_URL), // messengers need the whole address of a picture
    title: { template: `%s · ${shop}`, default: shop },
    alternates: { canonical: './' },
  };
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
