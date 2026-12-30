'use client';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { flushSync } from 'react-dom';

/** Whether it is dark, and what turns it round: the page melts from one mode into the other. Light until it is used. */
export function useDark() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';
  const change = () => setTheme(isDark ? 'light' : 'dark');
  const turn = () => {
    if (document.startViewTransition) document.startViewTransition(() => flushSync(change));
    else change();
  };
  return [isDark, turn] as const;
}

/** For the footer. Both words are there and the stylesheet shows one: the server does not know the mode. */
export function ThemeSwitch() {
  const t = useTranslations('common.prefs');
  const [, turn] = useDark();
  return (
    <button type="button" onClick={turn}>
      <span className="dark:hidden">{t('dark')}</span>
      <span className="not-dark:hidden">{t('light')}</span>
    </button>
  );
}
