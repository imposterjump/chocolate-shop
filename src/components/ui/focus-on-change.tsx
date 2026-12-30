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

/** From where one came to a page the last time. "Back" does not count: this is where "Back" leads from it. */
const from: Record<string, string> = {};
/** How many pages of this document lie behind this one. "Forward" counts as back, which only makes the arrow too careful. */
let steps = 0;
/**
 * Whether "Back" leads from here to another page of the shop. Never from the cart or an order into the checkout: that one
 * leads here again, or is over. An older browser cannot say itself that nothing lies before this page. There the count is
 * all we have, and it does not notice several pages at once, or one that was replaced.
 */
export const canGoBack = (here: string) =>
  steps > 0 &&
  !(/^\/(cart|orders)/.test(here) && from[here]?.startsWith('/checkout')) &&
  (!('navigation' in window) || window.navigation.canGoBack);

/** Whoever pressed a link goes on at its goal, with the keyboard and the screen reader too. */
export function FocusOnChange() {
  const page = usePathname();
  const last = useRef(page);
  const back = useRef('');
  const places = useRef<Record<string, number>>({}); // how far down one was on each page when one left it

  useEffect(() => {
    const stay = new AbortController();
    const { signal } = stay;
    const leave = () => {
      places.current[last.current] = scrollY;
    };
    const goBack = () => {
      leave();
      back.current = location.pathname;
    };
    addEventListener('popstate', goBack, { signal });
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

  useEffect(() => {
    if (last.current === page) return;
    const isBack = back.current === location.pathname;
    if (!isBack) from[page] = last.current;
    steps = isBack ? Math.max(0, steps - 1) : steps + 1;
    last.current = page;
    back.current = '';
    const place = places.current[page];
    if (!isBack) focusOn(location.hash);
    else if (place !== undefined) {
      scrollTo(0, place); // the browser does this too, but too early if the page had to be asked for once more
      if (location.hash) requestAnimationFrame(() => scrollTo(0, place)); // it goes to the # after that
    }
  }, [page]);

  return null;
}
