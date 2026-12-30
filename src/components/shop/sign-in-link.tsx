'use client';

import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';

/** Signing in leads back to this very page afterwards (FR-ENT-05). */
export function SignInLink({ className, children }: { className?: string; children: ReactNode }) {
  const here = usePathname();
  const isStart = here === '/' || here === '/sign-in';
  return (
    <Link href={isStart ? '/sign-in' : `/sign-in?next=${here}`} className={className}>
      {children}
    </Link>
  );
}
