import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Welcome } from '@/components/shop/entry/welcome';
import { OurBoxes } from '@/components/stage/our-boxes';
import { redirect } from '@/i18n/navigation';
import { safeNext } from '@/lib/next';
import { signInWays } from '@/server/queries/providers';
import { currentUser } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common.nav');
  return { title: t('signIn'), robots: { index: false } };
}

export default async function SignIn({ searchParams }: PageProps<'/[locale]/sign-in'>) {
  const [params, t, user, locale] = await Promise.all([
    searchParams,
    getTranslations('common.nav'),
    currentUser(),
    getLocale(),
  ]);
  const next = safeNext(params.next);
  if (user) redirect({ href: next, locale });
  if (signInWays().length === 0) notFound();
  return (
    <>
      <h1 className="sr-only">{t('signIn')}</h1>
      <OurBoxes slab={<Welcome next={next} isBack={params.error !== undefined} isPage />} />
    </>
  );
}
