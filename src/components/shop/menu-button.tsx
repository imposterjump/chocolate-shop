'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';

/** Only for whoever opens it. Without a connection there is no menu, but the page stays whole. */
const load = () =>
  import('./phone-menu').then(
    (file) => file.default,
    () => undefined,
  );

export function MenuButton({ all }: { all?: boolean }) {
  const t = useTranslations('common.nav');
  const [Menu, setMenu] = useState<Awaited<ReturnType<typeof load>>>();
  const open = async () => {
    const loaded = await load();
    setMenu(() => loaded);
  };
  const isOpen = Menu !== undefined;

  // Every link closes it, also the name of the shop above it, and a phone that is turned and has room for the links then
  useEffect(() => {
    if (!isOpen) return;
    const stay = new AbortController();
    const { signal } = stay;
    const close = () => setMenu(undefined);
    document.addEventListener('click', (event) => (event.target as Element).closest('a') && close(), { signal });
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
        className="menu-button md:hidden"
      >
        <Icon name="menu" className="size-6" />
      </button>
      {Menu && <Menu all={all} onClose={() => setMenu(undefined)} />}
    </>
  );
}
