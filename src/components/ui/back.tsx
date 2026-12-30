'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { canGoBack } from './focus-on-change';
import { Icon } from './icon';

type Props = {
  /** The list this page belongs to. It leads there for whoever came with a link, and without JavaScript */
  to: string;
  className?: string;
};

/** The arrow back to the page one came from, at the same place on it (FR-LNG-08). */
export function Back({ to, className = '' }: Props) {
  const t = useTranslations('common.nav');
  const router = useRouter();
  const here = usePathname();
  return (
    <Link
      href={here === to ? '/' : to}
      onNavigate={(event) => {
        if (!canGoBack(here)) return;
        event.preventDefault();
        router.back();
      }}
      aria-label={t('back')}
      className={`icon-link ${className}`}
    >
      <Icon name="back" className="size-6 rtl:-scale-x-100" />
    </Link>
  );
}
