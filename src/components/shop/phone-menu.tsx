'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { LanguageLink } from '@/components/ui/language-link';
import { useStill } from '@/components/ui/movement';
import { Switch } from '@/components/ui/switch';
import { useDark } from '@/components/ui/theme-switch';
import { Link } from '@/i18n/navigation';
import { setStill } from '@/lib/movement';
import type { Account } from '@/server/queries/account-link';
import { SignInLink } from './sign-in-link';

export type Props = {
  account?: Account;
  /** WhatsApp and "Call us" */
  children: ReactNode;
};

/** A list that hangs from the header, and the page stays visible below (FR-LNG-07). Open as long as it is rendered. */
export default function PhoneMenu({ account, onClose, children }: Props & { onClose: () => void }) {
  const t = useTranslations('common');
  const [isDark, turn] = useDark();
  const isStill = useStill();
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
          aria-label={t('nav.label')}
          className="menu"
        >
          <Dialog.Close className="nav-link">{t('nav.close')}</Dialog.Close>
          <div>
            <div className="menu-list">
              <Link href="/shop">{t('nav.shop')}</Link>
              <Link href={account?.isCustomer ? '/account' : '/orders'}>{t('nav.orders')}</Link>
              <Link href="/about">{t('nav.about')}</Link>
              {account?.name ? (
                <Link href="/account#me">
                  <bdi>{account.name}</bdi>
                </Link>
              ) : (
                account && <SignInLink>{t('nav.signIn')}</SignInLink>
              )}
              <div className="words">{children}</div>
              <LanguageLink />
              <Switch label={t('prefs.dark')} checked={isDark} onChange={turn} />
              <Switch label={t('prefs.movement')} checked={!isStill} onChange={() => setStill(!isStill)} />
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
