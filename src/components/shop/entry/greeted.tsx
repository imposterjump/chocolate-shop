'use client';

import { useEffect } from 'react';

/**
 * "Welcome back" is said once per visit: remembered when somebody leaves the page, so that it does not disappear while they
 * read it and the page refreshes itself.
 */
export function Greeted() {
  useEffect(() => {
    const remember = () => {
      // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API does not exist over plain http
      document.cookie = 'greeted=1; path=/; samesite=lax';
    };
    addEventListener('pagehide', remember);
    return () => {
      removeEventListener('pagehide', remember);
      remember();
    };
  }, []);
  return null;
}
