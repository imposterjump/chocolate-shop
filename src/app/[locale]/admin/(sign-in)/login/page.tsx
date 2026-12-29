import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { SignIn } from '@/components/admin/sign-in';
import { LanguageLink } from '@/components/ui/language-link';
import { TextLink } from '@/components/ui/link-button';
import { redirect } from '@/i18n/navigation';
import { currentUser, may } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.login'))('title') };
}

export default async function LoginPage() {
  const [t, user] = await Promise.all([getTranslations('admin.login'), currentUser()]);
  if (may(user, 'staff')) redirect({ href: '/admin', locale: await getLocale() });
  return (
    <>
      <h1>{t('title')}</h1>
      {user && <p className="mt-4">{t('noAccess')}</p>}
      <SignIn />
      <TextLink href="/admin/forgot">{t('forgot')}</TextLink>
      <LanguageLink className="text-link" />
    </>
  );
}
