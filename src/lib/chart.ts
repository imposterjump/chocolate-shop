import type { Locale } from '@/i18n/routing';
import { showShortDay, showWeekday } from './dates';
import { listWords } from './words';

type Day = { day: string; fils: number };
/** What one bar stands for, and what is written below it, if anything. A minor mark only where there is much room. */
export type Bar = { name: string; fils: number; mark?: string; isMinor?: boolean };

/**
 * A bar for each day. Below them a day of the month, or with more than two weeks only every seventh or fourteenth day. The
 * texts are made on the server: a browser may write a date in another way, and React would find what it does not expect.
 */
export function daysOf(days: Day[], today: string, locale: Locale): Bar[] {
  const [every, major] = days.length > 30 ? [14, 28] : days.length > 14 ? [7, 14] : [1, 6];
  return days.map(({ day, fils }, n) => {
    const ago = days.length - 1 - n;
    const mark = every === 1 ? String(Number(day.slice(8))) : showShortDay(day, locale);
    return {
      name: listWords([showWeekday(day, locale), showShortDay(day, locale)], locale),
      fils,
      mark: ago === 0 ? today : ago % every === 0 ? mark : undefined,
      isMinor: ago % major > 0,
    };
  });
}

/** A bar for each seven days, counted back from the last one: the first week may be shorter. */
export function weeksOf(days: Day[], locale: Locale): Bar[] {
  const bars: Bar[] = [];
  for (let end = days.length; end > 0; end -= 7) {
    const week = days.slice(Math.max(0, end - 7), end);
    const [first, last] = [week.at(0), week.at(-1)].map((one) => (one ? showShortDay(one.day, locale) : ''));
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
