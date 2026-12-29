import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { Account } from '@/components/shop/account-link';
import { firstName, shorten } from '@/lib/words';
import { currentUser } from '../session';
import { signInWays } from './providers';

/** "Sign in", or the first name of whoever is signed in. Nothing where nobody can sign in yet. */
export async function getAccountLink(): Promise<Account | undefined> {
  const [t, user] = await Promise.all([getTranslations('common.nav'), currentUser()]);
  if (user) return { name: shorten(firstName(user.name), 12) || t('orders') };
  return signInWays().length > 0 ? { signIn: t('signIn') } : undefined;
}
