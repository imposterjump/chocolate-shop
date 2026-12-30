'use client';

import { useLayoutEffect } from 'react';

/** The row that was pressed, or whose order was closed, and where it stood last. Kept outside: every page is drawn anew */
let held = '';
let last: number | undefined;

const topOf = (id: string) => {
  const row = document.getElementById(id);
  return row?.offsetParent ? row.getBoundingClientRect().top : undefined; // on a phone the list gives way to the order
};

/**
 * Beside an open order all rows are higher than without one. The row it belongs to stays where it is nevertheless, when it
 * opens and when it is closed. Safari would even go back to the top: a container that is new is empty there at first.
 */
export function HoldRow() {
  useLayoutEffect(() => {
    const now = topOf(held);
    if (now !== undefined && last !== undefined) scrollBy({ top: now - last, behavior: 'instant' });
    held = '';
    const hold = ({ target, defaultPrevented }: MouseEvent) => {
      const link = defaultPrevented ? (target as Element).closest('a') : null; // not what opens in another tab
      held = link?.closest('tr')?.id ?? link?.hash.slice(1) ?? ''; // the cross names its row
    };
    addEventListener('click', hold);
    return () => {
      removeEventListener('click', hold);
      last = topOf(held);
    };
  }, []);
  return null;
}
