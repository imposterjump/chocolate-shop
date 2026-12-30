'use client';

import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';

/** Whoever is signed in, by the first name. Without a name nobody is, but one can sign in here. */
export type Account = { name?: string };
type Props = { account: Account; className?: string; children: ReactNode };

/** To the own account, or to signing in, which leads back to this very page afterwards (FR-ENT-05). */
export function AccountLink({ account, className, children }: Props) {
  const here = usePathname();
  const isStart = here === '/' || here === '/sign-in';
  return (
    <Link href={account.name ? '/account' : isStart ? '/sign-in' : `/sign-in?next=${here}`} className={className}>
      {children}
    </Link>
  );
}
