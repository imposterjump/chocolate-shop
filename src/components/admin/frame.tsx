import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/shop/wordmark';
import { Toasts } from '@/components/ui/toast';
import { clientTexts } from '@/i18n/client-texts';
import { Sidebar, type Who } from './sidebar';

/** What stands around every page of the admin area. */
export async function AdminFrame({ children, ...who }: Who & { children: ReactNode }) {
  const t = await getTranslations('common.nav');
  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'admin')}>
      <a href="#content" className="skip">
        {t('skip')}
      </a>
      {/* First, so that it hears what a page says while it opens */}
      <Toasts />
      <div className="admin">
        <Sidebar {...who}>
          <Wordmark className="text-ink [--fs:23px] rtl:[--fs:28px]" />
        </Sidebar>
        <main id="content">{children}</main>
      </div>
    </NextIntlClientProvider>
  );
}
