'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';

type Props = { label: string; onClose: () => void; children: ReactNode };

/** A list that hangs from the header, and the page stays visible below (FR-LNG-07). Open as long as it is rendered. */
export default function Menu({ label, onClose, children }: Props) {
  const t = useTranslations('common.nav');
  const menu = useRef<HTMLDivElement>(null);
  const [page] = useState(() => location.pathname);

  // On Android the Back button closes it like a page. Other browsers do not offer that
  useEffect(() => {
    const { CloseWatcher } = window as { CloseWatcher?: new () => EventTarget & { destroy: () => void } };
    const watcher = CloseWatcher && new CloseWatcher();
    watcher?.addEventListener('close', onClose);
    return () => watcher?.destroy();
  }, [onClose]);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        {/* Above everything but the header: a tap beside the list closes it and presses nothing else */}
        <Dialog.Backdrop className="fixed inset-0 z-29" />
        {/* It takes the focus itself: on "Close" Safari would draw a frame, also after a finger */}
        <Dialog.Popup
          ref={menu}
          initialFocus={menu}
          finalFocus={() => location.pathname === page} // on the next page it stands on the title
          aria-label={label}
          className="menu"
        >
          <Dialog.Close className="nav-link">{t('close')}</Dialog.Close>
          <div>
            <div className="menu-list">{children}</div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
