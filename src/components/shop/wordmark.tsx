import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getShopName } from '@/server/queries/settings';

/** The only place that shows the name of the shop. It comes from the settings. */
export async function Wordmark({ className = '' }: { className?: string }) {
  const [t, name] = await Promise.all([getTranslations('common.nav'), getShopName()]);
  return (
    <Link href="/" className={`wordmark ${className}`} data-long={name.length > 12 || undefined}>
      {name}
      <span className="sr-only">{t('home')}</span>
    </Link>
  );
}
