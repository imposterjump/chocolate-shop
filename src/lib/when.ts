import type { Locale } from '@/i18n/routing';
import {
  addDays,
  dayToDb,
  dubaiDay,
  dubaiMinute,
  showClock,
  showDay,
  showShortDay,
  showTimes,
  showWeekday,
} from './dates';
import type { Translator } from './types';
import { listWords } from './words';

/** "tomorrow between 4 pm and 7 pm", "on Friday, 1 January between 10 am and 1 pm". For a delivery and for a pickup. */
export const whenText = (t: Translator, locale: Locale, time: { from: Date; until: Date }, now: Date): string =>
  t('common.when.between', {
    day: dayText(t, locale, dubaiDay(time.from), now),
    from: showClock(dubaiMinute(time.from), locale),
    to: showClock(dubaiMinute(time.until), locale),
  });

/** "4 pm to 7 pm": a time that can be chosen, below its day. */
export const rangeText = (t: Translator, locale: Locale, { from, until }: { from: Date; until: Date }): string =>
  t('common.when.range', { from: showClock(dubaiMinute(from), locale), to: showClock(dubaiMinute(until), locale) });

/** "Tomorrow, 31 Dec", "Friday, 1 Jan": a day that can be chosen. */
export function dayTitle(t: Translator, locale: Locale, day: string, now: Date): string {
  const today = dubaiDay(now);
  const isTomorrow = day === addDays(today, 1);
  const name = isTomorrow ? t('common.when.tomorrowTitle') : showWeekday(day, locale);
  return listWords([day === today ? t('common.when.todayTitle') : name, showShortDay(day, locale)], locale);
}

type Month = Parameters<typeof showDay>[3];
/** "yesterday", "today", "tomorrow", "28 December", or "28 Dec" in a narrow column. */
function dayName(t: Translator, locale: Locale, day: string, now: Date, month?: Month): string {
  const today = dubaiDay(now);
  if (day === today) return t('common.when.today');
  if (day === addDays(today, -1)) return t('common.when.yesterday');
  return day === addDays(today, 1) ? t('common.when.tomorrow') : showDay(day, locale, now, month);
}

/** "today, 2 pm", "yesterday, 9 am", "28 December, 2 pm": when something has happened. */
export const momentText = (t: Translator, locale: Locale, moment: Date, now: Date, month?: Month): string =>
  listWords([dayName(t, locale, dubaiDay(moment), now, month), showClock(dubaiMinute(moment), locale)], locale);

/** "tomorrow, 4 – 7 pm", "2 Jan, 10 am – 1 pm": a time in a column, where whenText is too long. */
export const shortWhen = (t: Translator, locale: Locale, { from, until }: { from: Date; until: Date }, now: Date) =>
  listWords(
    [dayName(t, locale, dubaiDay(from), now, 'short'), showTimes(dubaiMinute(from), dubaiMinute(until), locale)],
    locale,
  );

/**
 * "Friday, 1 January", or "Friday, 1 Jan", in one piece: a day on which something arrives. What is still to come is a
 * month away at most and needs no year. What has arrived long ago keeps it. In very large letters it is wider than a
 * phone: where it stands in a text, that has "wrap-anywhere".
 */
export function arrivalDay(locale: Locale, day: string, now: Date, month?: Month) {
  const date = showDay(day, locale, day > dubaiDay(now) ? dayToDb(day) : now, month);
  return listWords([showWeekday(day, locale), date], locale).replaceAll(' ', '\u00a0');
}

/** "today", "tomorrow", "on Friday, 1 January", inside a sentence. */
export function dayText(t: Translator, locale: Locale, day: string, now: Date, month?: Month): string {
  const today = dubaiDay(now);
  if (day === today) return t('common.when.today');
  if (day === addDays(today, 1)) return t('common.when.tomorrow');
  return t('common.when.onDay', { date: arrivalDay(locale, day, now, month) });
}
