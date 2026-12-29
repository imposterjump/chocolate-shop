import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';
import { addDays, dubaiDay, dubaiMinute, showClock, showDay, showWeekday } from '@/lib/dates';
import type { Times, When } from '@/lib/types';

type Props = { days: Times['days']; value: When; onChange: (when: When) => void; now: Date };

/** Every time that is not over yet. That one is full, closed or very soon stands beside it, and stops nobody (P4B-03). */
export function TimeChoice({ days, value, onChange, now }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const id = useId();
  const today = dubaiDay(now);
  const nameOf = (day: string) => {
    const name =
      day === today
        ? t('common.when.todayTitle')
        : day === addDays(today, 1)
          ? t('common.when.tomorrowTitle')
          : showWeekday(day, locale);
    return `${name}, ${showDay(day, locale, now)}`;
  };
  const withWhy = (text: string, why?: string | false) => (why ? `${text} (${why})` : text);
  const windows = days.find(({ day }) => day === value.day)?.windows ?? [];
  return (
    <fieldset className="grid grid-cols-2 gap-2.5">
      <legend className="mb-1.5 font-medium text-[.9375rem]">{t('admin.change.newTime')}</legend>
      <select
        aria-label={t('checkout.when.day')}
        id={`${id}-day`}
        className="input"
        value={value.day}
        onChange={({ target }) => {
          const next = days.find(({ day }) => day === target.value);
          const same = next?.windows.find((one) => one.id === value.windowId) ?? next?.windows[0];
          if (next && same) onChange({ day: next.day, windowId: same.id });
        }}
      >
        {days.map(({ day, closed }) => (
          <option key={day} value={day}>
            {withWhy(nameOf(day), closed && t('checkout.when.closed'))}
          </option>
        ))}
      </select>
      <select
        aria-label={t('checkout.when.time')}
        id={`${id}-time`}
        className="input"
        value={value.windowId}
        onChange={({ target }) => onChange({ day: value.day, windowId: target.value })}
      >
        {windows.map(({ id, from, until, reason }) => (
          <option key={id} value={id}>
            {withWhy(
              t('common.when.range', {
                from: showClock(dubaiMinute(from), locale),
                to: showClock(dubaiMinute(until), locale),
              }),
              reason && t(reason === 'FULL' ? 'checkout.when.full' : 'checkout.when.tooSoon'),
            )}
          </option>
        ))}
      </select>
    </fieldset>
  );
}
