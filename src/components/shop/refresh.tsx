'use client';

import { useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';

/**
 * Keeps an open page true: its prices and stock are never older than 30 seconds while somebody looks at it (FR-AST-03).
 * It looks at the clock every 3 seconds and asks after 25, at once when somebody comes back to the page.
 */
export function Refresh({ after = 25 }: { after?: number }) {
  const { refresh } = useRouter();
  useEffect(() => {
    const stay = new AbortController();
    const { signal } = stay;
    let last = Date.now();
    const look = async () => {
      if (document.hidden || Date.now() - last < after * 1000) return;
      last = Date.now();
      // A refresh that gets no answer loads the whole page anew, and one would see the error page of the browser
      const answer = await fetch('/api/health', { signal, cache: 'no-store' }).catch(() => null);
      if (answer?.ok) refresh();
      if (!answer) last = 0; // no connection, as on a phone that was just unlocked: asked again in 3 seconds
    };
    const clock = setInterval(look, 3_000);
    document.addEventListener('visibilitychange', look, { signal });
    return () => {
      clearInterval(clock);
      stay.abort();
    };
  }, [refresh, after]);
  return null;
}
