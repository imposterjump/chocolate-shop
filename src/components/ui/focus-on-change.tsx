'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';

/** The place the address names, or the title of the page */
export function focusOn(hash: string) {
  const goal = document.getElementById(hash.slice(1)) ?? document.querySelector<HTMLElement>('main h1');
  if (goal) goal.tabIndex = -1;
  goal?.focus({ preventScroll: true });
  return goal;
}

/** Whoever pressed a link goes on at its goal, with the keyboard and the screen reader too. */
export function FocusOnChange() {
  const page = usePathname();
  const last = useRef(page);
  const back = useRef('');

  useEffect(() => {
    const stay = new AbortController();
    const { signal } = stay;
    addEventListener('popstate', () => (back.current = location.pathname), { signal });
    // Within the page: Next.js leaves the focus behind, and does not even scroll when the address already is the same
    const jump = (event: MouseEvent) => {
      const link = (event.target as Element).closest('a');
      const stays = event.defaultPrevented && link?.hash && link.pathname === location.pathname;
      const goal = stays && focusOn(link.hash);
      if (goal && link.href === location.href) goal.scrollIntoView();
    };
    addEventListener('click', jump, { signal });
    return () => stay.abort();
  }, []);

  useEffect(() => {
    if (last.current === page) return;
    last.current = page;
    const isBack = back.current === location.pathname;
    back.current = '';
    if (!isBack) focusOn(location.hash); // after the Back button the browser does it
  }, [page]);

  return null;
}
