import type { Locale } from '@/i18n/routing';
import { addDays, dubaiDay, dubaiMinute, showClock, showDay, showShortDay, showWeekday } from './dates';
import type { Translator } from './types';
import { listWords } from './words';

/** "tomorrow between 4 pm and 7 pm", "on 2 January between 10 am and 1 pm". For a delivery and for a pickup. */
export const whenText = (t: Translator, locale: Locale, time: { from: Date; until: Date }, now: Date): string =>
  t('common.when.between', {
    day: dayText(t, locale, dubaiDay(time.from), now),
    from: showClock(dubaiMinute(time.from), locale),
    to: showClock(dubaiMinute(time.until), locale),
  });

/** "Tomorrow, 31 Dec", "Friday, 1 Jan": a day that can be chosen. */
export function dayTitle(t: Translator, locale: Locale, day: string, now: Date): string {
  const today = dubaiDay(now);
  const isTomorrow = day === addDays(today, 1);
  const name = isTomorrow ? t('common.when.tomorrowTitle') : showWeekday(day, locale);
  return listWords([day === today ? t('common.when.todayTitle') : name, showShortDay(day, locale)], locale);
}

/** "today, 2 pm", "yesterday, 9 am", "28 December, 2 pm": when something has happened. */
export function momentText(t: Translator, locale: Locale, moment: Date, now: Date): string {
  const day = dubaiDay(moment);
  const today = dubaiDay(now);
  const past = day === addDays(today, -1) ? t('common.when.yesterday') : showDay(day, locale, now);
  return listWords([day === today ? t('common.when.today') : past, showClock(dubaiMinute(moment), locale)], locale);
}

/** "today", "tomorrow", "on 2 January", inside a sentence. */
export function dayText(t: Translator, locale: Locale, day: string, now: Date): string {
  const today = dubaiDay(now);
  if (day === today) return t('common.when.today');
  if (day === addDays(today, 1)) return t('common.when.tomorrow');
  return t('common.when.onDay', { date: showDay(day, locale, now) });
}
