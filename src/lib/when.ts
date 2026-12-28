import type { Locale } from '@/i18n/routing';
import { addDays, dubaiDay, dubaiMinute, showClock, showDay } from './dates';
import type { Translator } from './types';

/** "tomorrow between 4 pm and 7 pm", "on 2 January between 10 am and 1 pm". For a delivery and for a pickup. */
export const whenText = (t: Translator, locale: Locale, time: { from: Date; until: Date }, now: Date): string =>
  t('common.when.between', {
    day: dayText(t, locale, dubaiDay(time.from), now),
    from: showClock(dubaiMinute(time.from), locale),
    to: showClock(dubaiMinute(time.until), locale),
  });

function dayText(t: Translator, locale: Locale, day: string, now: Date): string {
  const today = dubaiDay(now);
  if (day === today) return t('common.when.today');
  if (day === addDays(today, 1)) return t('common.when.tomorrow');
  return t('common.when.onDay', { date: showDay(day, locale, now) });
}
