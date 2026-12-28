'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LanguageLink } from '@/components/ui/language-link';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import { Link, usePathname } from '@/i18n/navigation';

const PAGES = ['dashboard', 'orders', 'clients', 'stock', 'items', 'codes', 'settings'] as const;
const FOR_STAFF: readonly string[] = ['orders', 'stock'];

export type Who = {
  role: 'owner' | 'staff';
  name: string;
  newOrders: number;
  /** For /style: the page that is marked */
  at?: string;
};

/** On a phone the entries are a row that scrolls. Moves only the row, never the page. */
function center(entry: HTMLAnchorElement | null) {
  const row = entry?.closest('aside');
  if (!entry || !row) return;
  const [inner, outer] = [entry, row].map((element) => element.getBoundingClientRect());
  if (inner && outer) row.scrollLeft += inner.x + inner.width / 2 - outer.x - outer.width / 2;
}

/** All pages of the admin, then your own corner. What a role may open is decided by the server, not here. */
export function Sidebar({ role, name, newOrders, at, children }: Who & { children: ReactNode }) {
  const t = useTranslations('admin');
  const here = usePathname();
  const path = at ?? here;

  return (
    <aside className="sidebar">
      {children}
      <nav aria-label={t('nav.label')}>
        {PAGES.filter((page) => role === 'owner' || FOR_STAFF.includes(page)).map((page) => {
          const href = page === 'dashboard' ? '/admin' : `/admin/${page}`;
          const isHere = path === href || (page !== 'dashboard' && path.startsWith(`${href}/`));
          return (
            <Link key={page} href={href} aria-current={isHere ? 'page' : undefined} ref={isHere ? center : undefined}>
              {t(`nav.${page}`)}
              {page === 'orders' && newOrders > 0 && <b>{newOrders}</b>}
            </Link>
          );
        })}
      </nav>
      <div>
        <span>{t('nav.me', { name, role: t(`role.${role}`) })}</span>
        <Link href="/">{t('nav.shop')}</Link>
        <LanguageLink />
        <ThemeSwitch />
        {/* P2C-01 connects it: until then nobody can be signed in */}
        <button type="button" data-leaves>
          {t('nav.signOut')}
        </button>
      </div>
    </aside>
  );
}
