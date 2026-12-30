import { useLocale, useTranslations } from 'next-intl';
import { Select } from '@/components/ui/select';
import { dubaiMinute, showClock } from '@/lib/dates';
import type { Times, When } from '@/lib/types';
import { dayTitle } from '@/lib/when';
import { TellRow } from './tell-row';

/** Every time that the team may choose, the one that stands there first, and the one that the order has if it is still to come */
export type TimesFor = { days: Times['days']; first: When | null; present: When | null };
type Props = Pick<TimesFor, 'days' | 'present'> & {
  value: When;
  onChange: (when: When) => void;
  now: Date;
  /** What is sent to the customer about a new time. Without it somebody else asks whether to tell them */
  tell?: { isOn: boolean; onChange: (isOn: boolean) => void };
};

/** Every time that is not over yet. That one is full, closed or very soon stands beside it, and stops nobody (P4B-03). */
export function TimeChoice({ days, present, value, onChange, now, tell }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const withWhy = (text: string, why?: string | false) => (why ? `${text} (${why})` : text);
  const windows = days.find(({ day }) => day === value.day)?.windows ?? [];
  const isSame = present?.day === value.day && present.windowId === value.windowId;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-2.5">
        <Select
          label={t('checkout.when.day')}
          value={value.day}
          options={days.map(({ day, closed }) => [
            day,
            withWhy(dayTitle(t, locale, day, now), closed && t('checkout.when.closed')),
          ])}
          onChange={(day) => {
            const next = days.find((one) => one.day === day);
            const same = next?.windows.find(({ id }) => id === value.windowId) ?? next?.windows[0];
            if (same) onChange({ day, windowId: same.id });
          }}
        />
        <Select
          label={t('checkout.when.time')}
          value={value.windowId}
          options={windows.map(({ id, from, until, reason }) => [
            id,
            withWhy(
              t('common.when.range', {
                from: showClock(dubaiMinute(from), locale),
                to: showClock(dubaiMinute(until), locale),
              }),
              reason && t(reason === 'FULL' ? 'checkout.when.full' : 'checkout.when.tooSoon'),
            ),
          ])}
          onChange={(windowId) => onChange({ day: value.day, windowId })}
        />
      </div>
      {tell && (isSame ? <p className="text-muted">{t('admin.change.sameTime')}</p> : <TellRow {...tell} />)}
    </>
  );
}
