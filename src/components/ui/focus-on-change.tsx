'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';

/** The place the address names, or the title of the page */
export function focusOn(hash: string) {
  const goal = document.getElementById(hash.slice(1)) ?? document.querySelector<HTMLElement>('main h1');
  if (goal) goal.tabIndex = -1;
  goal?.focus({ preventScroll: true });
  return goal;
}

/**
 * The pages of this document that lie behind this one, the last one at the end.
 * Undefined: the arrow has led on instead of back, the next page begins anew.
 */
let behind: string[] | undefined = [];
/**
 * To the page one came from. False when the shop has none, or when it is the checkout and one is in the cart or at an
 * order: that one leads here again, or is over. Then whoever asks leads on, and what lies behind is forgotten, because it
 * would only lead here again, round in a circle. An older browser cannot say itself that nothing lies before this page.
 * There the list is all we have, and it does not notice that a page was replaced.
 */
export function goBack(here: string, router: { back: () => void }) {
  const last = behind?.at(-1);
  const isOver = /^\/(cart|orders)/.test(here) && last?.startsWith('/checkout');
  const isThere = Boolean(last) && !isOver && (!('navigation' in window) || window.navigation.canGoBack);
  if (isThere) router.back();
  else behind = undefined;
  return isThere;
}

/** Whoever pressed a link goes on at its goal, with the keyboard and the screen reader too. */
export function FocusOnChange() {
  const page = usePathname();
  const last = useRef(page);
  const shown = useRef(page);
  const popped = useRef('');
  const isBack = useRef(false);
  const places = useRef<Record<string, number>>({}); // how far down one was on each page when one left it

  useEffect(() => {
    const stay = new AbortController();
    const { signal } = stay;
    const leave = () => {
      places.current[last.current] = scrollY;
    };
    const pop = () => {
      leave();
      popped.current = location.pathname;
    };
    addEventListener('popstate', pop, { signal });
    // Within the page: Next.js leaves the focus behind, and does not even scroll when the address already is the same
    const jump = (event: MouseEvent) => {
      leave();
      const link = (event.target as Element).closest('a');
      if (!event.defaultPrevented || link?.pathname !== location.pathname || link.search !== location.search) return;
      const goal = focusOn(link.hash);
      if (link.href !== location.href) return;
      if (link.hash) goal?.scrollIntoView();
      else scrollTo(0, 0);
    };
    addEventListener('click', jump, { signal });
    return () => stay.abort();
  }, []);

  // As soon as the page stands. The effect below waits until it has glided in, and a quick finger on the arrow does not
  useLayoutEffect(() => {
    if (last.current === page) return;
    isBack.current = popped.current === location.pathname;
    popped.current = '';
    // "Back" may skip several pages. One that is not in the list lies ahead: that was "Forward"
    const known = isBack.current && behind ? behind.lastIndexOf(page) : -1;
    if (known < 0) behind?.push(last.current);
    else behind?.splice(known);
    behind ??= [];
    last.current = page;
  }, [page]);

  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    const place = places.current[page];
    if (!isBack.current) focusOn(location.hash);
    else if (place !== undefined) {
      scrollTo(0, place); // the browser does this too, but too early if the page had to be asked for once more
      if (location.hash) requestAnimationFrame(() => scrollTo(0, place)); // it goes to the # after that
    }
  }, [page]);

  return null;
}
