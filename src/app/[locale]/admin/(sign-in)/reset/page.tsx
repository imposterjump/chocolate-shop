import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Reset } from '@/components/admin/reset';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.reset');
  return { title: t('title'), robots: { index: false }, referrer: 'no-referrer' };
}

/**
 * Opened from the email, over the library: it brings the secret of the link, or an error if that does not work any more.
 * With neither it was loaded again.
 */
export default async function ResetPage({ searchParams }: PageProps<'/[locale]/admin/reset'>) {
  const { token, error } = await searchParams;
  const t = await getTranslations('admin.reset');
  return (
    <>
      <h1>{t('title')}</h1>
      <Reset token={typeof token === 'string' ? token : undefined} isOld={error !== undefined} />
    </>
  );
}
