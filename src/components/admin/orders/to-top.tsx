'use client';

import { useEffect } from 'react';

/**
 * Beside the list an order opens without moving the page. Where the list gives way to it, it begins at its top.
 */
export function ToTop() {
  useEffect(() => {
    if (window.matchMedia('(width < 1280px)').matches) window.scrollTo(0, 0);
  }, []);
  return null;
}
