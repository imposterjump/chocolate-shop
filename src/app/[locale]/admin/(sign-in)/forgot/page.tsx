import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Forgot } from '@/components/admin/forgot';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.forgot'))('title') };
}

export default async function ForgotPage() {
  const t = await getTranslations('admin.forgot');
  return (
    <>
      <h1>{t('title')}</h1>
      <p className="mt-4 text-center">{t('text')}</p>
      <Forgot />
    </>
  );
}
