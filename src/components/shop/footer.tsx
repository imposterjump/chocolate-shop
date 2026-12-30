import { getTranslations } from 'next-intl/server';
import { LanguageLink } from '@/components/ui/language-link';
import { MovementSwitch } from '@/components/ui/movement';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import { Link } from '@/i18n/navigation';
import { getAccountLink } from '@/server/queries/account-link';
import { getSettings } from '@/server/queries/settings';
import { Contact } from './contact';
import { SignInLink } from './sign-in-link';
import { Wordmark } from './wordmark';

type Props = {
  /** Checkout and card page: only what one may want to read before ordering */
  isShort?: boolean;
};

export async function Footer({ isShort }: Props) {
  const [t, nav, { licence, trn }, account] = await Promise.all([
    getTranslations('common.footer'),
    getTranslations('common.nav'),
    getSettings(),
    isShort ? undefined : getAccountLink(),
  ]);
  const legal = (
    <>
      <Link href="/refunds">{t('refunds')}</Link>
      <Link href="/privacy">{t('privacy')}</Link>
      <Link href="/terms">{t('terms')}</Link>
    </>
  );
  if (isShort) {
    return (
      <footer className="footer max-md:mt-0 max-md:border-0 max-md:bg-tile">
        <nav className="words">{legal}</nav>
      </footer>
    );
  }
  return (
    <footer className="footer">
      <Wordmark className="text-ink [--fs:23px] max-md:basis-full rtl:[--fs:28px]" />
      <nav className="words md:ms-auto">
        <Link href="/about">{nav('about')}</Link>
        <Link href={account?.isCustomer ? '/account' : '/orders'}>{nav('orders')}</Link>
        {account && !account.name && <SignInLink>{nav('signIn')}</SignInLink>}
        <Contact />
        {legal}
      </nav>
      <div className="words basis-full">
        <LanguageLink />
        <ThemeSwitch />
        <MovementSwitch />
      </div>
      {(licence || trn) && (
        <p className="flex basis-full flex-wrap gap-x-7 pt-2 text-sm">
          {licence && <span>{t('licence', { number: licence })}</span>}
          {trn && <span>{t('trn', { number: trn })}</span>}
        </p>
      )}
    </footer>
  );
}
