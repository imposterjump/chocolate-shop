import { getTranslations } from 'next-intl/server';
import { LanguageLink } from '@/components/ui/language-link';
import { MovementSwitch } from '@/components/ui/movement';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import { Link } from '@/i18n/navigation';
import { getSettings } from '@/server/queries/settings';
import { WhatsApp } from './whatsapp';
import { Wordmark } from './wordmark';

/** all: for /style, also the links to pages that are still to be built */
export async function Footer({ all }: { all?: boolean }) {
  const [t, nav, { licence, trn }] = await Promise.all([
    getTranslations('common.footer'),
    getTranslations('common.nav'),
    getSettings(),
  ]);
  return (
    <footer className="footer">
      <Wordmark className="text-ink [--fs:23px] max-md:basis-full rtl:[--fs:28px]" />
      <nav className="words md:ms-auto">
        {all && <Link href="/about">{nav('about')}</Link>}
        {all && <Link href="/track">{nav('find')}</Link>}
        <WhatsApp />
        {all && <Link href="/refunds">{t('refunds')}</Link>}
        {all && <Link href="/privacy">{t('privacy')}</Link>}
        {all && <Link href="/terms">{t('terms')}</Link>}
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
