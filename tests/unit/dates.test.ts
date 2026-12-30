import { expect, test } from 'vitest';
import {
  addDays,
  atDubai,
  dayFromDb,
  dayToDb,
  dubaiDay,
  dubaiMinute,
  showClock,
  showDay,
  showTimes,
  weekday,
} from '@/lib/dates';

test.each([
  ['2026-12-28T19:59:59Z', '2026-12-28', 1439],
  ['2026-12-28T20:00:00Z', '2026-12-29', 0],
  ['2026-12-31T20:30:00Z', '2027-01-01', 30],
  ['2028-02-28T20:00:00Z', '2028-02-29', 0],
])('%s is %s, minute %i, in Dubai', (utc, day, minute) => {
  expect(dubaiDay(new Date(utc))).toBe(day);
  expect(dubaiMinute(new Date(utc))).toBe(minute);
});

test('a day and a minute in Dubai become a moment', () => {
  expect(atDubai('2026-12-28', 970).toISOString()).toBe('2026-12-28T12:10:00.000Z');
  expect(atDubai('2027-01-01', 0).toISOString()).toBe('2026-12-31T20:00:00.000Z');
  expect(atDubai('2026-12-31', 1440)).toEqual(atDubai('2027-01-01', 0));
});

test('days are counted across months and leap years', () => {
  expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2026-12-28', 30)).toBe('2027-01-27');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
});

test('the week starts on Monday', () => {
  expect(weekday('2026-12-28')).toBe(0);
  expect(weekday('2027-01-03')).toBe(6);
});

test('a day survives the way into the database and back', () => {
  for (const day of ['2026-12-28', '2028-02-29', '2027-01-01']) expect(dayFromDb(dayToDb(day))).toBe(day);
});

test.each([
  [0, '12 am', '12 ص'],
  [5, '12:05 am', '12:05 ص'],
  [600, '10 am', '10 ص'],
  [720, '12 pm', '12 م'],
  [960, '4 pm', '4 م'],
  [970, '4:10 pm', '4:10 م'],
  [1439, '11:59 pm', '11:59 م'],
  [1440, '12 am', '12 ص'],
])('minute %i is %s and %s', (minute, en, ar) => {
  const oneLine = (words: string) => words.replace(' ', '\u00a0');
  expect(showClock(minute, 'en')).toBe(oneLine(en));
  expect(showClock(minute, 'ar')).toBe(oneLine(ar));
});

test('a day in words, with the year only if it is another one', () => {
  const now = new Date('2026-12-28T08:00:00Z');
  expect(showDay('2026-12-28', 'en', now)).toBe('28 December');
  expect(showDay('2026-12-28', 'ar', now)).toBe('28 ديسمبر');
  expect(showDay('2027-01-02', 'en', now)).toBe('2 January 2027');
  expect(showDay('2027-01-02', 'ar', now)).toBe('2 يناير 2027');
});

test('the year is the one in Dubai', () => {
  expect(showDay('2027-01-02', 'en', new Date('2026-12-31T20:30:00Z'))).toBe('2 January');
});

test.each([
  [10, 13, '10 am – 1 pm', '10 ص – 1 م'],
  [16, 19, '4 – 7 pm', '4 – 7 م'],
  [9, 11.5, '9 – 11:30 am', '9 – 11:30 ص'],
  [21, 24, '9 pm – 12 am', '9 م – 12 ص'],
])('from %d to %d o’clock in a column, in one piece', (from, until, en, ar) => {
  const says = (locale: 'en' | 'ar') => showTimes(from * 60, until * 60, locale);
  const whole = (words: string) => words.replaceAll(' ', '\u00a0').replace('–', '–\u2060');
  expect(says('en')).toBe(whole(en));
  expect(says('ar')).toBe(whole(ar));
});
