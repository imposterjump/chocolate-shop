'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LanguageLink } from '@/components/ui/language-link';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import { toast } from '@/components/ui/toast';
import { Link, usePathname } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { forgetDevice, notifiesFor, rememberNotifies, thisEndpoint } from '@/lib/device';
import { answerOf } from '@/lib/result';
import { removeDevice } from '@/server/actions/admin/devices';

const PAGES = ['dashboard', 'orders', 'clients', 'stock', 'items', 'codes', 'settings'] as const;
const FOR_STAFF: readonly string[] = ['orders', 'stock'];
/** Not built yet: only /style shows them. Whoever builds one takes it out of this list. */
const COMING: readonly string[] = ['dashboard'];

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
  const problem = useTranslations('errors')('UNKNOWN');
  const here = usePathname();
  const path = at ?? here;
  const home = `/${useLocale()}/admin/login`;

  async function signOut() {
    // Nobody reads about orders here who is not signed in
    const endpoint = notifiesFor() ? await thisEndpoint() : undefined;
    if (endpoint) {
      const answer = await answerOf(removeDevice({ endpoint }));
      if (answer.ok) rememberNotifies(null);
      else if (answer.error.code === 'NOT_ALLOWED')
        await forgetDevice(); // signed out already, so the browser has to end it
      else return toast(problem);
    }
    const { error } = await authClient.signOut();
    if (error) return toast(problem); // still signed in, so it must not look like signed out
    location.assign(home); // the whole document: nothing of the admin stays in the memory of the browser
  }

  return (
    <aside className="sidebar">
      {children}
      <nav aria-label={t('nav.label')}>
        {PAGES.filter((page) => at || !COMING.includes(page))
          .filter((page) => role === 'owner' || FOR_STAFF.includes(page))
          .map((page) => {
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
        <Link href="/">{t('nav.shop')}</Link>
        <LanguageLink />
        <ThemeSwitch />
        <span>{t('nav.me', { name, role: t(`role.${role}`) })}</span>
        <button type="button" data-leaves onClick={signOut}>
          {t('nav.signOut')}
        </button>
      </div>
    </aside>
  );
}
