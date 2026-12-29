'use server';

import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { ENTRY } from '@/lib/entry';
import { safeNext } from '@/lib/next';

/** "Continue as guest". A form, so that it works before the page has loaded its script, and without any. */
export async function continueAsGuest(form: FormData) {
  (await cookies()).set(ENTRY.name, '1', ENTRY);
  const wanted = safeNext(form.get('next'));
  const next = wanted.startsWith('/account') ? '/' : wanted; // which would only ask a guest to sign in again
  // On the landing page the slab only gives way to the boxes
  if (next !== '/' || form.has('leaves')) redirect({ href: next, locale: await getLocale() });
}
