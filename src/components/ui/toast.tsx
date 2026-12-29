'use client';

import { Toast } from '@base-ui/react/toast';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

const manager = Toast.createToastManager();

/** Takes the message away as soon as it is no longer true. */
export const clearToast = () => manager.close('only');

let last = 0;

/**
 * Says for six seconds what has just happened, with a way back if there is one. A new message replaces the last.
 * The answer takes away this message, and no later one.
 */
export function toast(text: string, undo?: () => void) {
  const mine = ++last;
  const actionProps = undo && {
    onClick: () => {
      clearToast(); // first: nobody can press twice, and the focus returns to where it was
      undo();
    },
  };
  manager.add({ id: 'only', title: text, actionProps });
  return () => {
    if (mine === last) clearToast();
  };
}

/**
 * The place where they appear, once per layout. It adds 17 KB on arrival, with next/dynamic too, because it is rendered
 * at once. So only where messages are shown.
 */
export function Toasts() {
  const t = useTranslations('common');
  useEffect(keepAboveKeyboard, []);
  return (
    <Toast.Provider toastManager={manager} timeout={6000}>
      <Toast.Portal>
        <Toast.Viewport aria-label={t('messages')} className="toasts">
          <Message />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function Message() {
  const t = useTranslations('common.do');
  const { toasts } = Toast.useToastManager();
  return toasts.map((one) => (
    <Toast.Root key={one.id} toast={one} swipeDirection="down" className="toast">
      <Toast.Title render={<p />} className="flex-1" />
      {one.actionProps && <Toast.Action className="text-link">{t('undo')}</Toast.Action>}
    </Toast.Root>
  ));
}

/** The keyboard of a phone lies over the page, and over everything that stands at its lower edge. */
function keepAboveKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  const measure = () => {
    const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
    document.documentElement.style.setProperty('--keyboard', `${covered}px`);
  };
  measure(); // it may be open already
  view.addEventListener('resize', measure);
  view.addEventListener('scroll', measure);
  return () => {
    view.removeEventListener('resize', measure);
    view.removeEventListener('scroll', measure);
  };
}
