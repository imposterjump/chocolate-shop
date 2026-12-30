import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useRef, useState } from 'react';
import { ChoiceCell } from '@/components/ui/choice-cell';
import { OptionRow, Options } from '@/components/ui/option-row';
import { addDays, dubaiDay, dubaiMinute, showClock, showShortDay, showWeekday } from '@/lib/dates';
import { showOpened } from '@/lib/opened';
import { type Day, nextDays, type timeOf, timeOn, whyNot } from '@/lib/times';
import type { Times } from '@/lib/types';
import { whenText } from '@/lib/when';
import type { Part } from './part';
import { Wrong } from './wrong';

/** Only for whoever wants another date. */
const load = () =>
  import('@/components/ui/calendar').then(
    (file) => file.default,
    () => undefined,
  );

type Props = Part & {
  times: Times;
  time: ReturnType<typeof timeOf>;
  hours: number;
  now: Date;
  /** Why the time that stood here is not possible any more */
  news?: ReactNode;
};

/** "When should it arrive?" The earliest time is chosen already, days and times come only for whoever wants another one. */
export function When({ draft, change, times, time, hours, now, news }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [Calendar, setCalendar] = useState<Awaited<ReturnType<typeof load>>>();
  const another = useRef<HTMLButtonElement>(null);
  const title = <h2 className="display">{t(draft.isPickup ? 'checkout.when.titlePickup' : 'checkout.when.title')}</h2>;
  if (!time) {
    return (
      <section>
        {title}
        <Wrong>{t('item.noDelivery')}</Wrong>
      </section>
    );
  }

  const { when } = time;
  const isPicking = draft.when !== null;
  const isWrong = news || time.isGone;
  const ahead = t(draft.isPickup ? 'common.when.aheadPickup' : 'common.when.ahead', { hours }); // nothing for 0 hours
  const today = dubaiDay(now);
  const nameOf = (day: string) => {
    if (day === today) return t('common.when.todayTitle');
    return day === addDays(today, 1) ? t('common.when.tomorrowTitle') : showWeekday(day, locale);
  };
  const reasonOf = (day: Day) => {
    const why = whyNot(day);
    return why && t(`checkout.when.${why}`);
  };
  const first = nextDays(times, 5);
  const isOther = !first.some(({ day }) => day === when.day);
  const windows = times.days.find(({ day }) => day === when.day)?.windows ?? [];
  const goTo = (day: Day) => change({ when: timeOn(day, when) });

  return (
    <section>
      <Options
        question={title}
        hint={
          (isWrong || ahead) && (
            <>
              {isWrong && <Wrong>{news || t('errors.SLOT_UNAVAILABLE')}</Wrong>}
              {ahead}
            </>
          )
        }
      >
        <OptionRow
          type="radio"
          name="when"
          label={t('checkout.when.first')}
          hint={times.first && whenText(t, locale, times.first, now)}
          checked={!isPicking}
          onChange={() => change({ when: null })}
        />
        <OptionRow
          type="radio"
          name="when"
          label={t('checkout.when.pick')}
          checked={isPicking}
          onChange={({ target }) => {
            change({ when });
            showOpened(target);
          }}
        />
      </Options>
      {isPicking && (
        <>
          <fieldset className="choices mt-4.5 [--least:5.25rem] [--most:30%] min-[1200px]:[--most:15%]">
            <legend className="sr-only">{t('checkout.when.day')}</legend>
            {first.map((day) => (
              <ChoiceCell
                key={day.day}
                name="day"
                above={nameOf(day.day)}
                label={showShortDay(day.day, locale)}
                reason={reasonOf(day)}
                checked={day.day === when.day}
                onChange={() => goTo(day)}
              />
            ))}
            <button
              ref={another}
              type="button"
              className="cell [--cell-h:72px]"
              aria-current={isOther || undefined}
              onPointerDown={load}
              onClick={async () => {
                const loaded = await load();
                setCalendar(() => loaded);
              }}
            >
              {isOther ? (
                <>
                  <small className="text-sm">{showWeekday(when.day, locale)}</small>
                  <span className="font-medium text-[1.0625rem]">{showShortDay(when.day, locale)}</span>
                </>
              ) : (
                t('checkout.when.another')
              )}
            </button>
          </fieldset>
          <fieldset className="choices mt-4 [--least:8.5rem] [--most:23%]">
            <legend className="sr-only">{t('checkout.when.time')}</legend>
            {windows.map(({ id, from, until, reason }) => (
              <ChoiceCell
                key={id}
                name="time"
                label={t('common.when.range', {
                  from: showClock(dubaiMinute(from), locale),
                  to: showClock(dubaiMinute(until), locale),
                })}
                reason={reason && t(reason === 'FULL' ? 'checkout.when.full' : 'checkout.when.tooSoon')}
                checked={id === when.windowId}
                onChange={() => change({ when: { day: when.day, windowId: id } })}
              />
            ))}
          </fieldset>
        </>
      )}
      {Calendar && (
        <Calendar
          title={t('checkout.when.another')}
          days={times.days.map((day) => ({ day: day.day, reason: reasonOf(day) }))}
          value={when.day}
          onChoose={(chosen) => {
            const day = times.days.find(({ day }) => day === chosen);
            if (day) goTo(day);
            setCalendar(undefined);
          }}
          onClose={() => setCalendar(undefined)}
          opener={another}
        />
      )}
    </section>
  );
}
