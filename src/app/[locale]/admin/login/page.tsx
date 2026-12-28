import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { SignIn } from '@/components/admin/sign-in';
import { Wordmark } from '@/components/shop/wordmark';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.login'))('title') };
}

export default async function LoginPage() {
  const t = await getTranslations('admin.login');
  const { common, admin } = await getMessages();
  return (
    <main className="login">
      <Wordmark className="[--fs:25px] md:[--fs:29px] rtl:[--fs:32px] rtl:md:[--fs:36px]" />
      <h1>{t('title')}</h1>
      {/* Strangers do not get the other texts of the admin */}
      <NextIntlClientProvider messages={{ common, admin: { login: admin.login } }}>
        <SignIn />
      </NextIntlClientProvider>
    </main>
  );
}
