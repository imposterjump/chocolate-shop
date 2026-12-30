import { getTranslations } from 'next-intl/server';
import { Back } from '@/components/ui/back';
import { LanguageLink } from '@/components/ui/language-link';
import { Link } from '@/i18n/navigation';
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

const PART = 'flex items-center gap-5.5 md:gap-7.5';
const WIDE = 'nav-link max-md:hidden';
// A phone has room for them only where no arrow stands
const FIRST = 'nav-link max-md:not-group-data-[at=first]:hidden';

export async function Header({ back }: Props) {
  const [t, account] = await Promise.all([getTranslations('common.nav'), !back && getAccountLink()]);
  return (
    <HeaderFrame>
      <nav aria-label={t('label')} className={PART}>
        {back ? (
          <Link href={back.href} className="nav-link">
            {back.text}
          </Link>
        ) : (
          <>
            <Back to="/#all" className="group-data-[at=first]:hidden md:hidden md:group-data-[at=close]:grid" />
            <MenuButton account={account || undefined} />
            <LanguageLink className={`${FIRST} md:hidden max-[359px]:hidden`} />
            <Link href="/#all" className={WIDE}>
              {t('chocolates')}
            </Link>
            <Link href="/about" className={WIDE}>
              {t('about')}
            </Link>
          </>
        )}
      </nav>
      <Wordmark className="text-center [--fs:25px] md:[--fs:29px] rtl:[--fs:32px] rtl:md:[--fs:36px]" />
      {!back && (
        <div className={`${PART} justify-end`}>
          <LanguageLink className={WIDE} />
          {account && (
            <AccountLink account={account} className={account.name ? WIDE : FIRST}>
              {account.name ? <bdi>{account.name}</bdi> : t('enter')}
            </AccountLink>
          )}
          <CartLink />
        </div>
      )}
    </HeaderFrame>
  );
}
