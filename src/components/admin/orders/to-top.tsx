'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * Beside the list an order opens without moving the page. Where the list gives way to it, it begins at its top. Not when
 * the browser has just loaded this page: until it starts somebody may have scrolled, and would be thrown back up. And not
 * when the link leads to a place further down (#history).
 */
export function ToTop() {
  const isDrawnHere = useSyncExternalStore(
    never,
    () => true,
    () => false, // the server has drawn it
  );
  const [cameByLink] = useState(isDrawnHere);
  useEffect(() => {
    if (cameByLink && !location.hash && window.matchMedia('(width < 1280px)').matches) window.scrollTo(0, 0);
  }, [cameByLink]);
  return null;
}
