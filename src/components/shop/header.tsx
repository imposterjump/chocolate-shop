import { getTranslations } from 'next-intl/server';
import { LanguageLink } from '@/components/ui/language-link';
import { Link } from '@/i18n/navigation';
import { HeaderFrame } from './header-frame';
import { MenuButton } from './menu-button';
import { Wordmark } from './wordmark';

type Props = {
  /** Checkout and card page: nothing but the way back and the name of the shop */
  back?: { href: string; text: string };
  /** For /style: also the links to pages that are still to be built */
  all?: boolean;
};

export async function Header({ back, all }: Props) {
  const t = await getTranslations('common.nav');
  return (
    <HeaderFrame>
      <nav aria-label={t('label')} className="flex items-center gap-7.5">
        {back ? (
          <Link href={back.href} className="nav-link">
            {back.text}
          </Link>
        ) : (
          <>
            <MenuButton all={all} />
            <Link href="/#all" className="nav-link max-md:hidden">
              {t('chocolates')}
            </Link>
            {all && (
              <Link href="/about" className="nav-link max-md:hidden">
                {t('about')}
              </Link>
            )}
          </>
        )}
      </nav>
      <Wordmark className="text-center [--fs:25px] md:[--fs:29px] rtl:[--fs:32px] rtl:md:[--fs:36px]" />
      {!back && (
        <div className="flex items-center justify-end gap-7.5">
          <LanguageLink className={all ? 'nav-link max-md:hidden' : 'nav-link'} />
          {all && (
            <>
              <Link href="/sign-in" className="nav-link max-md:hidden">
                {t('signIn')}
              </Link>
              <Link href="/cart" className="nav-link">
                {t('cartCount', { count: 2 })}
              </Link>
            </>
          )}
        </div>
      )}
    </HeaderFrame>
  );
}
