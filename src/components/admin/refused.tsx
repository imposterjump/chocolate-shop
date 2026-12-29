import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { dubaiMinute, showClock } from '@/lib/dates';
import type { Failure } from '@/lib/result';

/** What the server said, and where one can do something about it. In a new tab, because this page is not saved. */
export function Refused({ code, details }: Failure) {
  const t = useTranslations();
  const locale = useLocale();
  const here = usePathname();
  const time = details?.time ? showClock(dubaiMinute(new Date(details.time)), locale) : '';
  const link = (href: string, label: string) => (
    <Link href={href} target="_blank" className="text-link">
      {label}
    </Link>
  );
  return (
    <span role="alert">
      {t(code === 'UNKNOWN' ? 'admin.save.noAnswer' : `errors.${code}`, { ...details, time })}{' '}
      {code === 'CHANGED_MEANWHILE' && link(here, t('admin.save.look'))}
      {code === 'NOT_ALLOWED' && link('/admin/login', t('admin.login.button'))}
    </span>
  );
}
