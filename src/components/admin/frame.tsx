import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { HeaderFrame } from '@/components/shop/header-frame';
import { Wordmark } from '@/components/shop/wordmark';
import { MenuButton } from '@/components/ui/menu-button';
import { Toasts } from '@/components/ui/toast';
import { clientTexts } from '@/i18n/client-texts';
import { Link } from '@/i18n/navigation';
import { Pages, type Who } from './pages';

/** What stands around every page of the admin area: on a phone the header of the shop, on a wide screen a sidebar. */
export async function AdminFrame({ children, ...who }: Who & { children: ReactNode }) {
  const [t, skip] = await Promise.all([getTranslations('admin.nav'), getTranslations('common.nav')]);
  const label = t('label');
  const pages = <Pages {...who} />;
  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'admin')}>
      <a href="#content" className="skip">
        {skip('skip')}
      </a>
      {/* First, so that it hears what a page says while it opens */}
      <Toasts />
      <div className="admin">
        <HeaderFrame>
          <nav aria-label={label}>
            <MenuButton label={label}>{pages}</MenuButton>
          </nav>
          <Wordmark href="/admin" className="text-center [--fs:25px] rtl:[--fs:32px]" />
          {who.newOrders > 0 && (
            <Link href="/admin/orders?tab=new" className="nav-link justify-self-end">
              {t('new', { count: who.newOrders })}
            </Link>
          )}
        </HeaderFrame>
        <aside className="sidebar">
          <Wordmark href="/admin" className="[--fs:27px] rtl:[--fs:33px]" />
          <nav aria-label={label}>{pages}</nav>
        </aside>
        <main id="content">{children}</main>
      </div>
    </NextIntlClientProvider>
  );
}
