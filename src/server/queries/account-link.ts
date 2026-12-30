import 'server-only';
import { getTranslations } from 'next-intl/server';
import { firstName, shorten } from '@/lib/words';
import { currentUser, isCustomer, type User } from '../session';
import { signInWays } from './providers';

/** Whoever is signed in, by the first name. Without a name nobody is, but one can sign in here. */
export type Account = {
  name?: string;
  /** "My orders" are on the account page. The team has none: what they order here, this device remembers */
  isCustomer?: boolean;
};

/** Nothing where nobody can sign in yet. */
export async function getAccountLink(): Promise<Account | undefined> {
  const [t, user] = await Promise.all([getTranslations(), currentUser()]);
  const nameOf = ({ name }: User) => shorten(firstName(name), 12) || t('account.details.title'); // Apple may send none
  if (user) return { name: nameOf(user), isCustomer: isCustomer(user) };
  return signInWays().length > 0 ? {} : undefined;
}
