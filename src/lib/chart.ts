import type { Locale } from '@/i18n/routing';
import { showClock, showMonth, showShortDay, showShortMonth, showWeekday } from './dates';
import { listWords } from './words';

/** What was sold at a time: in an hour of today ("14"), on a day ("2026-12-28") or in a month ("2026-12"). */
export type Sold = { at: string; fils: number };
export type Unit = 'hour' | 'day' | 'month';
/** What one bar stands for, and what is written below it, if anything, from how much room on: as much as phones have, or more. */
export type Bar = { name: string; fils: number; mark?: string; from?: 'phones' | 'wide' };

/**
 * A bar for each hour, day or month. The texts are made on the server: a browser may write a date in another way, and React
 * would find what it does not expect.
 */
export function barsOf(unit: Unit, sold: Sold[], words: { now: string; today: string }, locale: Locale): Bar[] {
  const many = sold.length;
  if (unit === 'hour') {
    const clock = (hour: number) => showClock(hour * 60, locale);
    const bars = sold.map(({ at, fils }) => {
      const hour = Number(at);
      return { name: `${clock(hour)} – ${clock(hour + 1)}`, fils, mark: clock(hour) };
    });
    return marked(bars, many > 12 ? [6, 6] : many > 6 ? [3, 3] : [1, 1], words.now);
  }
  if (unit === 'month') {
    const bars = sold.map(({ at, fils }) => ({
      name: showMonth(`${at}-01`, locale),
      fils,
      mark: many > 12 ? at.slice(0, 4) : showShortMonth(`${at}-01`, locale), // whole names would touch in the second year
    }));
    return marked(bars, many > 48 ? [24, 24] : many > 12 ? [12, 12] : many > 6 ? [1, 3] : [1, 1]);
  }
  const bars = sold.map(({ at, fils }) => ({
    name: listWords([showWeekday(at, locale), showShortDay(at, locale)], locale),
    fils,
    mark: many > 14 ? showShortDay(at, locale) : many > 7 ? String(Number(at.slice(8))) : shortWeekday(at, locale),
  }));
  if (many <= 7) return marked(bars, [1, 2], words.today, 'phones');
  return marked(bars, many > 30 ? [14, 28] : many > 14 ? [7, 14] : [1, 6], words.today);
}

/** "Thu", «خميس»: below a bar there is more room than for the one letter of the calendar. */
const shortWeekday = (day: string, locale: Locale) =>
  locale === 'ar' ? showWeekday(day, locale).replace('ال', '') : showWeekday(day, locale, true);

/** Every so many bars keep their mark, with little room fewer of them, counted back from the last one, which always has one. */
const marked = (bars: Bar[], [every, major]: [number, number], last?: string, from: Bar['from'] = 'wide'): Bar[] =>
  bars.map(({ mark, ...bar }, n) => {
    const ago = bars.length - 1 - n;
    if (ago % every > 0) return bar;
    return { ...bar, mark: ago === 0 ? (last ?? mark) : mark, ...(ago % major > 0 && { from }) };
  });

/** A bar for each seven days, counted back from the last one: the first week may be shorter. */
export function weeksOf(days: Sold[], locale: Locale): Bar[] {
  const bars: Bar[] = [];
  for (let end = days.length; end > 0; end -= 7) {
    const week = days.slice(Math.max(0, end - 7), end);
    const [first, last] = [week.at(0), week.at(-1)].map((one) => (one ? showShortDay(one.at, locale) : ''));
    const fils = week.reduce((sum, one) => sum + one.fils, 0);
    bars.unshift({ name: `${first} – ${last}`, fils, mark: bars.length % 6 === 0 ? last : undefined });
  }
  return bars;
}

/**
 * The numbers beside a chart: from 0 up in two or three round steps, the last one as high as the highest bar or above.
 * Without any sale they go up to 1,000 dirhams.
 */
export function scaleOf(fils: number) {
  const highest = fils || 100_000;
  const least = highest / 3;
  const power = 10 ** Math.floor(Math.log10(least));
  const step = power * ([1, 2, 2.5, 5].find((round) => round * power >= least) ?? 10);
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, n) => n * step);
}

/** How a sum has changed, in whole percent. Without any sale now or before there is nothing to compare. */
export function changeOf(fils: number, before: number) {
  if (fils === 0 || before === 0) return undefined;
  const percent = Math.round((fils / before - 1) * 100);
  return { way: percent > 0 ? 'more' : percent < 0 ? 'less' : 'same', percent: Math.abs(percent) };
}
