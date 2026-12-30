'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

/** Does this click lead away from the page? A new tab, a file, a phone number or a jump within the page does not. */
function wayOut(event: MouseEvent) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null;
  const pressed = (event.target as Element).closest<HTMLElement>('a, [data-leaves]');
  if (!(pressed instanceof HTMLAnchorElement)) return pressed;
  const { origin, pathname, search, target } = pressed;
  const isHere = pathname === location.pathname && search === location.search;
  const stays = target || pressed.hasAttribute('download') || isHere;
  return origin !== location.origin || stays ? null : pressed;
}

/**
 * Rendered as long as something is not saved. Links and "Sign out" ask our question, closing the tab asks the browser's.
 * The Back button cannot be stopped reliably, so it is not. The page where it leads says what became of it.
 */
export function LeaveGuard({ onLeave }: { onLeave: () => void }) {
  const t = useTranslations('admin.save');
  const [pressed, setPressed] = useState<HTMLElement | null>(null);
  const leaves = useRef(false);

  useEffect(() => {
    const stay = new AbortController();
    const { signal } = stay;
    addEventListener('beforeunload', (event) => !leaves.current && event.preventDefault(), { signal });
    // Before anybody else hears of the click
    const ask = (event: MouseEvent) => {
      if (!event.isTrusted) return; // our own, after "Leave"
      leaves.current = false; // whoever is still here after all is asked again
      const way = wayOut(event);
      if (!way) return;
      event.preventDefault();
      event.stopPropagation();
      setPressed(way);
    };
    document.addEventListener('click', ask, { capture: true, signal });
    return () => stay.abort();
  }, []);

  if (!pressed) return null;
  const leave = () => {
    leaves.current = true;
    onLeave();
    setPressed(null);
    pressed.click();
  };
  return (
    <Dialog title={t('leave')} text={t('leaveText')} onClose={() => setPressed(null)}>
      <Button onClick={() => setPressed(null)}>{t('stay')}</Button>
      <Button kind="quiet" onClick={leave}>
        {t('go')}
      </Button>
    </Dialog>
  );
}
