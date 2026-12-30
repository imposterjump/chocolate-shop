import type { Locale } from '@/i18n/routing';

// Dubai is UTC+4 all year, there is no summer time (BR-24). A day is a text such as 2026-12-28,
// a time of day is minutes after midnight. Nothing here depends on the time zone of the computer.
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const DUBAI = 4 * 60 * MINUTE;

/** For @db.Date columns: midnight UTC of that day. */
export const dayToDb = (day: string) => new Date(`${day}T00:00:00Z`);
export const dayFromDb = (date: Date) => date.toISOString().slice(0, 10);

export const dubaiDay = (at: Date) => dayFromDb(new Date(at.getTime() + DUBAI));
export const dubaiMinute = (at: Date) => Math.floor(((at.getTime() + DUBAI) % DAY) / MINUTE);
export const atDubai = (day: string, minute: number) => new Date(dayToDb(day).getTime() + minute * MINUTE - DUBAI);

export const addDays = (day: string, n: number) => dayFromDb(new Date(dayToDb(day).getTime() + n * DAY));
/** When the last so many days have begun, today included: 1 is the last midnight. */
export const startOfDays = (days: number, now: Date) => atDubai(addDays(dubaiDay(now), 1 - days), 0);
/** On how many days something has been, from the first one until today: 1 if it began today. */
export const daysSince = (first: Date, now: Date) =>
  Math.round((dayToDb(dubaiDay(now)).getTime() - dayToDb(dubaiDay(first)).getTime()) / DAY) + 1;
/** 0 = Monday */
export const weekday = (day: string) => (dayToDb(day).getUTCDay() + 6) % 7;

/** 970 is "4:10 pm", 960 is "4 pm", never torn over two lines. A delivery time may end at 1440, midnight. */
export function showClock(minute: number, locale: Locale): string {
  const hour = Math.floor(minute / 60) % 24;
  const rest = minute % 60;
  const half = hour < 12 ? { en: 'am', ar: 'ص' } : { en: 'pm', ar: 'م' };
  return `${hour % 12 || 12}${rest ? `:${String(rest).padStart(2, '0')}` : ''}\u00a0${half[locale]}`;
}

/** "10 am – 1 pm", "4 – 7 pm": the half of the day once, if it is the same. */
export function showTimes(from: number, until: number, locale: Locale): string {
  const [first, last] = [showClock(from, locale), showClock(until, locale)];
  const [time, half] = first.split('\u00a0');
  return `${last.endsWith(`\u00a0${half}`) ? time : first}\u00a0–\u2060\u00a0${last}`;
}

/** 600 is "10:00" in a field for a time, midnight at the end of a day is "00:00". */
export const typeClock = (minute: number) =>
  [Math.floor(minute / 60) % 24, minute % 60].map((part) => String(part).padStart(2, '0')).join(':');

/** What such a field holds, in minutes. Null while it is empty. */
export function readClock(typed: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(typed);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const inWords = (day: string, locale: Locale, parts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === 'ar' ? 'ar-AE' : 'en-GB', {
    ...parts,
    timeZone: 'UTC',
    numberingSystem: 'latn',
  }).format(dayToDb(day));

/** "28 December", with the year only if it is not this year. In a narrow column "28 Dec". */
export const showDay = (day: string, locale: Locale, now: Date, month: 'long' | 'short' = 'long') =>
  inWords(day, locale, {
    day: 'numeric',
    month,
    year: day.slice(0, 4) === dubaiDay(now).slice(0, 4) ? undefined : 'numeric',
  });

/** "28 Dec" */
export const showShortDay = (day: string, locale: Locale) => inWords(day, locale, { day: 'numeric', month: 'short' });
/** "December 2026" */
export const showMonth = (day: string, locale: Locale) => inWords(day, locale, { month: 'long', year: 'numeric' });
/** "Dec", in Arabic a month has no short name */
export const showShortMonth = (day: string, locale: Locale) => inWords(day, locale, { month: 'short' });
/** "Monday", or as short as it fits above a column: "Mon", «ن» */
export const showWeekday = (day: string, locale: Locale, isShort?: boolean) =>
  inWords(day, locale, { weekday: !isShort ? 'long' : locale === 'ar' ? 'narrow' : 'short' });
