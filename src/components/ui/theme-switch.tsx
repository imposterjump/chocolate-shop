'use client';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { flushSync } from 'react-dom';
import { isStill } from '@/lib/movement';

/** The page melts from one mode into the other. Until it is used, the shop follows the device. */
export function ThemeSwitch() {
  const t = useTranslations('common.prefs');
  const { resolvedTheme, setTheme } = useTheme();
  const change = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  const melt = () => {
    if (isStill() || !document.startViewTransition) change();
    else document.startViewTransition(() => flushSync(change));
  };
  // Both words are there and the stylesheet shows one: the server does not know the mode
  return (
    <button type="button" onClick={melt}>
      <span className="dark:hidden">{t('dark')}</span>
      <span className="not-dark:hidden">{t('light')}</span>
    </button>
  );
}
