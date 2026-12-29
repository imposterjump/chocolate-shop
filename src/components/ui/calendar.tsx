'use client';

import { Dialog as Base } from '@base-ui/react/dialog';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, type RefObject, useRef, useState } from 'react';
import { addDays, dayToDb, showDay, showMonth, showWeekday, weekday } from '@/lib/dates';
import { TextLink } from './link-button';

type Props = {
  title: string;
  /** One after the other, without a gap */
  days: { day: string; reason?: string }[];
  value: string;
  onChoose: (day: string) => void;
  onClose: () => void;
  /** What has opened it gets the focus back. An iPhone gives none to a button that is tapped, so it has to be named */
  opener: RefObject<HTMLElement | null>;
};

const monthOf = (day: string) => day.slice(0, 7);
/** Every week of a month, from Monday on. Days of the months beside it are empty places. */
function weeksOf(month: string) {
  const first = `${month}-01`;
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, n) => addDays(start, week * 7 + n)).map((day) =>
      monthOf(day) === month ? day : null,
    ),
  ).filter((week) => week.some((day) => day !== null));
}

/** One month at a time. The arrow keys go from day to day, like in every calendar. */
export default function Calendar({ title, days, value, onChoose, onClose, opener }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const table = useRef<HTMLTableElement>(null);
  const [at, setAt] = useState(value); // the day that the keys stand on. Its month is shown
  const [first = '', last = ''] = [days[0]?.day, days.at(-1)?.day];
  const month = monthOf(at);
  const within = (day: string) => (day < first ? first : day > last ? last : day);
  const next = addDays(`${month}-28`, 7);

  const onKey = (event: KeyboardEvent) => {
    const forward = document.dir === 'rtl' ? -1 : 1;
    const step = { ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7 }[event.key];
    if (!step) return;
    event.preventDefault();
    setAt(within(addDays(at, step)));
    requestAnimationFrame(() => table.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus());
  };

  return (
    <Base.Root open onOpenChange={(open) => !open && onClose()}>
      <Base.Portal>
        <Base.Backdrop className="dialog-dim" />
        <Base.Popup
          className="dialog"
          finalFocus={opener}
          initialFocus={() => table.current?.querySelector<HTMLElement>('[tabindex="0"]') ?? true}
        >
          <div className="flex items-baseline justify-between gap-4">
            <Base.Title className="display [--fs:1.6rem]">{title}</Base.Title>
            <TextLink onClick={onClose}>{t('common.nav.close')}</TextLink>
          </div>
          <div className="mt-3 flex min-h-11 items-center justify-between gap-4">
            <p aria-live="polite" className="font-medium">
              {showMonth(at, locale)}
            </p>
            <div className="flex gap-5">
              {month > monthOf(first) && (
                <TextLink onClick={() => setAt(within(addDays(`${month}-01`, -1)))}>
                  {t('checkout.when.earlier')}
                </TextLink>
              )}
              {month < monthOf(last) && (
                <TextLink onClick={() => setAt(`${monthOf(next)}-01`)}>{t('checkout.when.later')}</TextLink>
              )}
            </div>
          </div>
          <table ref={table} onKeyDown={onKey} className="calendar">
            <thead>
              <tr>
                {weeksOf('2024-01')[0]?.map((day) => (
                  <th key={day} scope="col" abbr={showWeekday(day ?? '', locale)}>
                    {showWeekday(day ?? '', locale, true)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeksOf(month).map((week) => (
                <tr key={week.find((day) => day !== null)}>
                  {week.map((day, n) => {
                    // biome-ignore lint/suspicious/noArrayIndexKey: an empty place has nothing but its number
                    if (!day) return <td key={n} />;
                    const known = days.find((one) => one.day === day);
                    const isOff = !known || known.reason;
                    return (
                      <td key={day}>
                        <button
                          type="button"
                          tabIndex={day === at ? 0 : -1}
                          aria-label={[showWeekday(day, locale), showDay(day, locale, dayToDb(day)), known?.reason]
                            .filter(Boolean)
                            .join(', ')}
                          aria-current={day === value || undefined}
                          aria-disabled={isOff ? true : undefined}
                          onClick={() => (isOff ? setAt(within(day)) : onChoose(day))}
                        >
                          {dayToDb(day).getUTCDate()}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
