import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Reset } from '@/components/admin/reset';
import { redirect } from '@/i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.reset');
  return { title: t('title'), robots: { index: false }, referrer: 'no-referrer' };
}

/** Opened from the email. Without the secret of the link there is nothing to do here. */
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  if (typeof token !== 'string') return redirect({ href: '/admin/forgot', locale: await getLocale() });
  const t = await getTranslations('admin.reset');
  return (
    <>
      <h1>{t('title')}</h1>
      <Reset token={token} />
    </>
  );
}
