import 'server-only';
import { getTranslations } from 'next-intl/server';
import { firstName, shorten } from '@/lib/words';
import { currentUser } from '../session';
import { signInWays } from './providers';

/** Whoever is signed in, by the first name. Without a name nobody is, but one can sign in here. */
export type Account = { name?: string };

/** Nothing where nobody can sign in yet. */
export async function getAccountLink(): Promise<Account | undefined> {
  const [t, user] = await Promise.all([getTranslations('common.nav'), currentUser()]);
  if (user) return { name: shorten(firstName(user.name), 12) || t('orders') };
  return signInWays().length > 0 ? {} : undefined;
}
