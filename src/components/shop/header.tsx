import { getTranslations } from 'next-intl/server';
import { Back } from '@/components/ui/back';
import { LanguageLink } from '@/components/ui/language-link';
import { MenuButton } from '@/components/ui/menu-button';
import { MovementRow } from '@/components/ui/movement';
import { ThemeRow } from '@/components/ui/theme-switch';
import { Link } from '@/i18n/navigation';
import { getAccountLink } from '@/server/queries/account-link';
import { CartLink } from './cart/cart-link';
import { Contact } from './contact';
import { HeaderFrame } from './header-frame';
import { SignInLink } from './sign-in-link';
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
  const [t, account] = await Promise.all([getTranslations('common.nav'), back ? undefined : getAccountLink()]);
  const mine = account?.isCustomer ? '/account' : '/orders';
  return (
    <HeaderFrame>
      <nav aria-label={t('label')} className={PART}>
        {back ? (
          <Link href={back.href} className="nav-link">
            {back.text}
          </Link>
        ) : (
          <>
            <Back to="/shop" className="group-data-[at=first]:hidden md:hidden md:group-data-[at=close]:grid" />
            <MenuButton label={t('label')}>
              <Link href="/shop">{t('shop')}</Link>
              <Link href={mine}>{t('orders')}</Link>
              <Link href="/about">{t('about')}</Link>
              {account?.name ? (
                <Link href="/account#me">
                  <bdi>{account.name}</bdi>
                </Link>
              ) : (
                account && <SignInLink>{t('signIn')}</SignInLink>
              )}
              <div className="words">
                <Contact />
              </div>
              <LanguageLink />
              <ThemeRow />
              <MovementRow />
            </MenuButton>
            <LanguageLink className={`${FIRST} md:hidden max-[359px]:hidden`} />
            <Link href="/shop" className={WIDE}>
              {t('shop')}
            </Link>
            <Link href={mine} className={WIDE}>
              {t('orders')}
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
          {account?.name ? (
            <Link href="/account" className={WIDE}>
              <bdi>{account.name}</bdi>
            </Link>
          ) : (
            account && <SignInLink className={FIRST}>{t('enter')}</SignInLink>
          )}
          <CartLink />
        </div>
      )}
    </HeaderFrame>
  );
}
