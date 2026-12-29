import 'server-only';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import { redirect } from '@/i18n/navigation';
import { auth } from './auth';

export type Team = 'staff' | 'owner';

/** Who is signed in. Asked from the database every time: a new role or a switched-off account counts at once. */
export const currentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role };
});
export type User = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/** The owner may do everything that the staff may do. */
export const may = (user: User | null, role: Team): user is User =>
  user?.role === 'owner' || (role === 'staff' && user?.role === 'staff');

export const isCustomer = (user: User | null): user is User => user?.role === 'customer';

/** The first line of the account page. The team has none, its place is the admin. */
export async function requireCustomer() {
  const user = await currentUser();
  if (isCustomer(user)) return user;
  return redirect({ href: user ? '/admin' : '/sign-in?next=/account', locale: await getLocale() });
}

/**
 * The first line of every page of the admin. The layout around a page is not enough: it does not run again when somebody
 * goes from page to page, and a page is sent even when its layout refuses.
 */
export async function requireRole(role: Team) {
  const user = await currentUser();
  if (may(user, role)) return user;
  if (may(user, 'staff')) notFound();
  return redirect({ href: '/admin/login', locale: await getLocale() });
}
