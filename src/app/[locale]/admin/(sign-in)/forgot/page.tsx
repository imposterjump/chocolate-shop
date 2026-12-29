import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Forgot } from '@/components/admin/forgot';
import { LanguageLink } from '@/components/ui/language-link';
import { TextLink } from '@/components/ui/link-button';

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
      <TextLink href="/admin/login">{t('back')}</TextLink>
      <LanguageLink className="text-link" />
    </>
  );
}
