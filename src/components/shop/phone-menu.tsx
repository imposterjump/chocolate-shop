'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { LanguageLink } from '@/components/ui/language-link';
import { MovementSwitch } from '@/components/ui/movement';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import { Link } from '@/i18n/navigation';
import { type Account, AccountLink } from './account-link';

const LARGE = 'display py-2.25 [--fs:2.05rem]';

/** Open as long as it is rendered. It takes the place of the slab: glass on a stage, paper elsewhere. */
export default function PhoneMenu({ account, onClose }: { account?: Account; onClose: () => void }) {
  const t = useTranslations('common.nav');
  const [onStage] = useState(() => document.querySelector('.stage') !== null);
  const menu = useRef<HTMLDivElement>(null);
  const [page] = useState(() => location.pathname);

  // On Android the Back button closes it like a page. Other browsers do not offer that
  useEffect(() => {
    const { CloseWatcher } = window as { CloseWatcher?: new () => EventTarget & { destroy: () => void } };
    const watcher = CloseWatcher && new CloseWatcher();
    watcher?.addEventListener('close', onClose);
    return () => watcher?.destroy();
  }, [onClose]);

  const link = (href: string, text: string) => (
    <Link href={href} className={LARGE}>
      {text}
    </Link>
  );
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        {/* It takes the focus itself: on "Close" Safari would draw a frame, also after a finger */}
        <Dialog.Popup
          ref={menu}
          initialFocus={menu}
          finalFocus={() => location.pathname === page} // on the next page it stands on the title
          aria-label={t('label')}
          className="menu"
        >
          <Dialog.Close className="nav-link">{t('close')}</Dialog.Close>
          <div className={onStage ? 'menu-panel slab' : 'menu-panel bg-paper'}>
            <div className="menu-words">
              <nav className="mt-auto grid justify-items-start gap-1">
                {link('/#all', t('chocolates'))}
                {link('/about', t('about'))}
                {link('/track', t('find'))}
                {account &&
                  ('name' in account ? (
                    link('/account', t('orders'))
                  ) : (
                    <AccountLink account={account} className={LARGE} />
                  ))}
              </nav>
              <div className="words border-hair border-t pt-2 font-medium *:min-h-12">
                <LanguageLink />
                <ThemeSwitch />
                <MovementSwitch />
              </div>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
