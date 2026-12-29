import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ENTRY } from '@/lib/entry';
import { getAccountLink } from '@/server/queries/account-link';
import { AccountLink } from './account-link';
import { CartLink } from './cart/cart-link';
import { HeaderFrame } from './header-frame';
import { MenuButton } from './menu-button';
import { Wordmark } from './wordmark';

type Props = {
  /** Checkout and card page: nothing but the way back and the name of the shop */
  back?: { href: string; text: string };
};

export async function Header({ back }: Props) {
  const [t, kept, account] = await Promise.all([getTranslations('common.nav'), cookies(), !back && getAccountLink()]);
  return (
    <HeaderFrame>
      <nav aria-label={t('label')} className="flex items-center gap-7.5">
        {back ? (
          <Link href={back.href} className="nav-link">
            {back.text}
          </Link>
        ) : (
          <>
            <MenuButton account={account || undefined} />
            <Link href="/#all" className="nav-link max-md:hidden">
              {t('chocolates')}
            </Link>
            <Link href="/about" className="nav-link max-md:hidden">
              {t('about')}
            </Link>
          </>
        )}
      </nav>
      <Wordmark className="text-center [--fs:25px] md:[--fs:29px] rtl:[--fs:32px] rtl:md:[--fs:36px]" />
      {!back && (
        <div className="flex items-center justify-end gap-7.5">
          <CartLink isFirstVisit={!kept.has(ENTRY.name)}>
            {account && <AccountLink account={account} className="nav-link max-md:hidden" />}
          </CartLink>
        </div>
      )}
    </HeaderFrame>
  );
}
