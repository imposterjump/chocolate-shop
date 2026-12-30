'use client';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Switch } from './switch';

const never = () => () => {};

/** Whether it is dark, and what turns it round: the page melts from one mode into the other. Light until it is used. */
function useDark() {
  const { theme, setTheme } = useTheme();
  // The server does not know it, so the page begins without: typedEarly would take a switch that differs from what the
  // server sent for one that was just touched, and turn the mode round
  const isKnown = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const isDark = isKnown && theme === 'dark';
  const change = () => setTheme(isDark ? 'light' : 'dark');
  const turn = () => {
    if (document.startViewTransition) document.startViewTransition(() => flushSync(change));
    else change();
  };
  return [isDark, turn] as const;
}

/** For the footer. Both words are there and the stylesheet shows one, so that it is right from the start. */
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

/** A row with a switch: for the menu of a phone, and for "You and this device" in the admin. */
export function ThemeRow() {
  const t = useTranslations('common.prefs');
  const [isDark, turn] = useDark();
  return <Switch label={t('dark')} checked={isDark} onChange={turn} />;
}
