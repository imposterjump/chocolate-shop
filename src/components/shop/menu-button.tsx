'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { usePathname } from '@/i18n/navigation';
import type { Account } from './account-link';

/** Only for whoever opens it. Without a connection there is no menu, and the line at the top of the page says why. */
const load = () =>
  import('./phone-menu').then(
    (file) => file.default,
    () => undefined,
  );

export function MenuButton({ account }: { account?: Account }) {
  const t = useTranslations('common.nav');
  const [Menu, setMenu] = useState<Awaited<ReturnType<typeof load>>>();
  const page = usePathname();
  const [last, setLast] = useState(page);
  if (page !== last) {
    // The next page closes it. Until that is there, the pressed word shows that it comes
    setLast(page);
    setMenu(undefined);
  }
  const open = async () => {
    const loaded = await load();
    setMenu(() => loaded);
  };
  const isOpen = Menu !== undefined;

  // A link to a place on this page closes it at once, and so does a phone that is turned and has room for the links then
  useEffect(() => {
    if (!isOpen) return;
    const stay = new AbortController();
    const { signal } = stay;
    const close = () => setMenu(undefined);
    const press = (event: MouseEvent) => {
      if ((event.target as Element).closest('a')?.pathname === location.pathname) close();
    };
    document.addEventListener('click', press, { signal });
    matchMedia('(min-width: 901px)').addEventListener('change', close, { signal });
    return () => stay.abort();
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        aria-label={t('open')}
        aria-expanded={isOpen}
        onPointerDown={load}
        onClick={open}
        className="menu-button icon-link md:hidden"
      >
        <Icon name="menu" className="size-6" />
      </button>
      {Menu && <Menu account={account} onClose={() => setMenu(undefined)} />}
    </>
  );
}
