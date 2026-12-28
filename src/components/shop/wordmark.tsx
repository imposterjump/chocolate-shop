import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getSettings } from '@/server/queries/settings';

/** The only place that shows the name of the shop. It comes from the settings. */
export async function Wordmark({ className = '' }: { className?: string }) {
  const [t, locale, { nameEn, nameAr }] = await Promise.all([
    getTranslations('common.nav'),
    getLocale(),
    getSettings(),
  ]);
  const name = locale === 'ar' ? nameAr : nameEn;
  return (
    <Link href="/" className={`wordmark ${className}`} data-long={name.length > 12 || undefined}>
      {name}
      <span className="sr-only">{t('home')}</span>
    </Link>
  );
}
