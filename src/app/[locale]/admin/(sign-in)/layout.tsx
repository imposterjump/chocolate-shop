import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/shop/wordmark';

export const metadata = { manifest: '/admin.webmanifest' };

/** Around signing in and choosing a password. Strangers do not get the other texts of the admin. */
export default async function SignInLayout({ children }: { children: ReactNode }) {
  const { common, errors, admin } = await getMessages();
  const { login, forgot, reset, save } = admin;
  return (
    <main className="login">
      <div className="slab">
        <Wordmark className="[--fs:25px] md:[--fs:29px] rtl:[--fs:32px] rtl:md:[--fs:36px]" />
        <NextIntlClientProvider messages={{ common, errors, admin: { login, forgot, reset, save } }}>
          {children}
        </NextIntlClientProvider>
      </div>
    </main>
  );
}
