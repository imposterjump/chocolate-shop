import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Elsewhere } from '@/components/shop/order/elsewhere';
import { Forget } from '@/components/shop/order/forget';
import { Orders } from '@/components/shop/order/orders';
import { SignInLink } from '@/components/shop/sign-in-link';
import { clientTexts } from '@/i18n/client-texts';
import { redirect } from '@/i18n/navigation';
import { getMyOrders, knownHere } from '@/server/queries/orders';
import { signInWays } from '@/server/queries/providers';
import { currentUser, isCustomer } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('title'), robots: { index: false } };
}

/** "My orders" without an account: what this device knows, and the way to any other order (FR-ORD-04). */
export default async function OrdersOfDevice() {
  const [t, locale, user, known] = await Promise.all([getTranslations(), getLocale(), currentUser(), knownHere()]);
  if (isCustomer(user)) redirect({ href: '/account', locale });
  const { running, earlier } = await getMyOrders(known);
  const isEmpty = running.length + earlier.length === 0;
  return (
    <NextIntlClientProvider
      messages={await clientTexts('common', 'errors', 'item', 'cart', 'checkout', 'order', 'account')}
    >
      <div className="page account">
        <h1 className="display">{t('account.title')}</h1>
        <Orders running={running} earlier={earlier} />
        <p className={isEmpty ? undefined : 'text-muted mt-6'}>
          {t(isEmpty ? 'account.device.none' : 'account.device.text')} {!isEmpty && <Forget />}
        </p>
        <Elsewhere isOpen={isEmpty}>
          {!user && signInWays().length > 0 && (
            <p>
              {t('account.device.signIn')} <SignInLink className="text-link">{t('common.nav.signIn')}</SignInLink>
            </p>
          )}
        </Elsewhere>
      </div>
    </NextIntlClientProvider>
  );
}
