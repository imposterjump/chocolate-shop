'use client';

import { Link, usePathname } from '@/i18n/navigation';

export type Account = { name: string } | { signIn: string };

/** The name of whoever is signed in, or "Sign in", which leads back to this very page afterwards (FR-ENT-05). */
export function AccountLink({ account, className }: { account: Account; className?: string }) {
  const here = usePathname();
  const isStart = here === '/' || here === '/sign-in';
  return 'name' in account ? (
    <Link href="/account" className={className}>
      <bdi>{account.name}</bdi>
    </Link>
  ) : (
    <Link href={isStart ? '/sign-in' : `/sign-in?next=${here}`} className={className}>
      {account.signIn}
    </Link>
  );
}
