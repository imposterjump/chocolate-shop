'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';

const PAGES = ['dashboard', 'orders', 'clients', 'stock', 'items', 'codes', 'settings'] as const;
const FOR_STAFF: readonly string[] = ['orders', 'stock', 'settings'];

export type Who = {
  role: 'owner' | 'staff';
  newOrders: number;
  /** For /style: the page that is marked */
  at?: string;
};

/** The pages of the admin, for the sidebar and the menu of a phone. What somebody may open is decided by the server. */
export function Pages({ role, newOrders, at }: Who) {
  const t = useTranslations('admin.nav');
  const here = usePathname();
  const path = at ?? here;
  return PAGES.filter((page) => role === 'owner' || FOR_STAFF.includes(page)).map((page) => {
    const place = page === 'dashboard' ? '/admin' : `/admin/${page}`;
    const isHere = path === place || (page !== 'dashboard' && path.startsWith(`${place}/`));
    const href = page === 'settings' && role === 'staff' ? `${place}/me` : place; // the only part they have
    return (
      <Link key={page} href={href} aria-current={isHere ? 'page' : undefined}>
        <span className="in-aria-[current]:text-link">{t(page)}</span>
        {page === 'orders' && newOrders > 0 && (
          <b className="ms-auto ps-3 text-sm font-medium">{t('new', { count: newOrders })}</b>
        )}
      </Link>
    );
  });
}
