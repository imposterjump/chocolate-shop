import { createTranslator } from 'next-intl';
import { expect, test } from 'vitest';
import { whenText } from '@/lib/when';
import commonAr from '../../messages/ar/common.json';
import common from '../../messages/en/common.json';

const en = createTranslator({ locale: 'en', messages: { common } });
const ar = createTranslator({ locale: 'ar', messages: { common: commonAr } });
const now = new Date('2026-12-28T09:10:00Z'); // 1:10 pm in Dubai

test('as soon as possible', () => {
  const when = { type: 'ASAP', dueAt: new Date('2026-12-28T11:10:00Z') } as const;
  expect(whenText(en, 'en', when, now)).toBe('today by 3:10 pm');
  expect(whenText(ar, 'ar', when, now)).toBe('اليوم قبل 3:10 م');
});

test('a chosen day and time', () => {
  const at = (day: string) => ({ type: 'SCHEDULED', day, start: 960, end: 1140 }) as const;
  expect(whenText(en, 'en', at('2026-12-29'), now)).toBe('tomorrow between 4 pm and 7 pm');
  expect(whenText(en, 'en', at('2026-12-30'), now)).toBe('on 30 December between 4 pm and 7 pm');
  expect(whenText(en, 'en', at('2027-01-02'), now)).toBe('on 2 January 2027 between 4 pm and 7 pm');
  expect(whenText(ar, 'ar', at('2026-12-29'), now)).toBe('غدًا بين 4 م و7 م');
});

test('today ends at midnight in Dubai', () => {
  const when = { type: 'SCHEDULED', day: '2026-12-29', start: 600, end: 780 } as const;
  expect(whenText(en, 'en', when, new Date('2026-12-28T19:59:00Z'))).toMatch(/^tomorrow/);
  expect(whenText(en, 'en', when, new Date('2026-12-28T20:00:00Z'))).toMatch(/^today/);
});
