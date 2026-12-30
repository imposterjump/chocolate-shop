import { createTranslator } from 'next-intl';
import { expect, test } from 'vitest';
import { atDubai } from '@/lib/dates';
import { momentText, shortWhen, whenText as withOneLineTimes } from '@/lib/when';
import commonAr from '../../messages/ar/common.json';
import common from '../../messages/en/common.json';

const en = createTranslator({ locale: 'en', messages: { common } });
const ar = createTranslator({ locale: 'ar', messages: { common: commonAr } });
const now = new Date('2026-12-28T09:10:00Z'); // 1:10 pm in Dubai
const whenText = (...all: Parameters<typeof withOneLineTimes>) => withOneLineTimes(...all).replaceAll('\u00a0', ' ');
const afternoon = (day: string) => ({ from: atDubai(day, 16 * 60), until: atDubai(day, 19 * 60) });

test('a day and a time', () => {
  expect(whenText(en, 'en', afternoon('2026-12-29'), now)).toBe('tomorrow between 4 pm and 7 pm');
  expect(whenText(en, 'en', afternoon('2026-12-30'), now)).toBe('on 30 December between 4 pm and 7 pm');
  expect(whenText(en, 'en', afternoon('2027-01-02'), now)).toBe('on 2 January 2027 between 4 pm and 7 pm');
  expect(whenText(ar, 'ar', afternoon('2026-12-29'), now)).toBe('غدًا بين 4 م و7 م');
});

test('today ends at midnight in Dubai', () => {
  const time = afternoon('2026-12-29');
  expect(whenText(en, 'en', time, new Date('2026-12-28T19:59:00Z'))).toMatch(/^tomorrow/);
  expect(whenText(en, 'en', time, new Date('2026-12-28T20:00:00Z'))).toMatch(/^today/);
});

test('a time that ends at midnight still belongs to its day', () => {
  const time = { from: atDubai('2026-12-29', 21 * 60), until: atDubai('2026-12-29', 24 * 60) };
  expect(whenText(en, 'en', time, now)).toBe('tomorrow between 9 pm and 12 am');
});

test('when something has happened: today and yesterday by name, the year only if it is another one', () => {
  const says = (at: string, t = en, locale: 'en' | 'ar' = 'en') =>
    momentText(t, locale, new Date(at), now).replaceAll('\u00a0', ' ');
  expect(says('2026-12-28T06:30:00Z')).toBe('today, 10:30 am');
  expect(says('2026-12-27T20:00:00Z')).toBe('today, 12 am'); // midnight in Dubai
  expect(says('2026-12-27T19:59:00Z')).toBe('yesterday, 11:59 pm');
  expect(says('2026-12-26T19:59:00Z')).toBe('26 December, 11:59 pm');
  expect(says('2025-12-28T10:00:00Z')).toBe('28 December 2025, 2 pm');
  expect(says('2026-12-27T05:00:00Z', ar, 'ar')).toBe('أمس، 9 ص');
});

test('in a narrow column: the day and the time, in short words', () => {
  const says = (day: string, t = en, locale: 'en' | 'ar' = 'en') =>
    shortWhen(t, locale, afternoon(day), now).replaceAll('\u00a0', ' ').replace('\u2060', '');
  expect(says('2026-12-27')).toBe('yesterday, 4 – 7 pm');
  expect(says('2026-12-28')).toBe('today, 4 – 7 pm');
  expect(says('2026-12-31')).toBe('31 Dec, 4 – 7 pm');
  expect(says('2027-01-02')).toBe('2 Jan 2027, 4 – 7 pm');
  expect(says('2026-12-29', ar, 'ar')).toBe('غدًا، 4 – 7 م');
  expect(says('2026-12-31', ar, 'ar')).toBe('31 ديسمبر، 4 – 7 م');
});
