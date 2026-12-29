import { getTranslations } from 'next-intl/server';
import { LanguageLink } from '@/components/ui/language-link';
import { MovementSwitch } from '@/components/ui/movement';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import { Link } from '@/i18n/navigation';
import { getSettings } from '@/server/queries/settings';
import { WhatsApp } from './whatsapp';
import { Wordmark } from './wordmark';

type Props = {
  /** For /style: also the links to pages that are still to be built */
  all?: boolean;
  /** Checkout and card page: only what one may want to read before ordering */
  isShort?: boolean;
};

export async function Footer({ all, isShort }: Props) {
  const [t, nav, { licence, trn }] = await Promise.all([
    getTranslations('common.footer'),
    getTranslations('common.nav'),
    getSettings(),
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
        {all && <Link href="/track">{nav('find')}</Link>}
        <WhatsApp />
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
