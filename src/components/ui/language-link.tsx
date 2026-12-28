'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';

/** The same page in the other language. A plain link, because the whole document changes with it. */
export function LanguageLink({ className }: { className?: string }) {
  const t = useTranslations('common.prefs');
  const other = useLocale() === 'ar' ? 'en' : 'ar';
  const path = usePathname();
  const query = useSearchParams().toString();
  return (
    <a
      href={`/${other}${path === '/' ? '' : path}${query && `?${query}`}`}
      hrefLang={other}
      lang={other}
      className={className}
    >
      {t('otherLanguage')}
    </a>
  );
}
