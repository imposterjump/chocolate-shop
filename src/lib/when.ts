import type { Locale } from '@/i18n/routing';
import { addDays, dubaiDay, dubaiMinute, showClock, showDay } from './dates';
import type { Translator } from './types';

type DeliveryTime = { type: 'ASAP'; dueAt: Date } | { type: 'SCHEDULED'; day: string; start: number; end: number };

/** "today by 3:10 pm", "tomorrow between 4 pm and 7 pm", "on 2 January between 10 am and 1 pm". */
export function whenText(t: Translator, locale: Locale, when: DeliveryTime, now: Date): string {
  if (when.type === 'ASAP') {
    return t('common.when.by', {
      day: dayText(t, locale, dubaiDay(when.dueAt), now),
      time: showClock(dubaiMinute(when.dueAt), locale),
    });
  }
  return t('common.when.between', {
    day: dayText(t, locale, when.day, now),
    from: showClock(when.start, locale),
    to: showClock(when.end, locale),
  });
}

function dayText(t: Translator, locale: Locale, day: string, now: Date): string {
  const today = dubaiDay(now);
  if (day === today) return t('common.when.today');
  if (day === addDays(today, 1)) return t('common.when.tomorrow');
  return t('common.when.onDay', { date: showDay(day, locale, now) });
}
