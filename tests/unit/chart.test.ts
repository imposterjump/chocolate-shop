import { expect, test } from 'vitest';
import { daysOf, scaleOf, weeksOf } from '@/lib/chart';
import { addDays } from '@/lib/dates';

const FIRST = '2026-10-02';
const days = (count: number, filsOf = (_: number) => 100) =>
  Array.from({ length: count }, (_, n) => ({ day: addDays(FIRST, n), fils: filsOf(n) }));
const marks = (bars: { mark?: string }[]) => bars.flatMap(({ mark }) => mark ?? []);

test.each([
  [196_000, [0, 100_000, 200_000]],
  [200_000, [0, 100_000, 200_000]],
  [200_100, [0, 100_000, 200_000, 300_000]],
  [610_000, [0, 250_000, 500_000, 750_000]],
  [1_650_000, [0, 1_000_000, 2_000_000]],
  [100_000_000, [0, 50_000_000, 100_000_000]], // a million dirhams on one day
  [100, [0, 50, 100]],
  [0, [0, 50_000, 100_000]], // the first day of the shop
])('%i fils stand below round numbers', (highest, scale) => {
  expect(scaleOf(highest)).toEqual(scale);
});

test('the highest bar is never above the scale and never lost in it', () => {
  for (let highest = 25; highest < 5_000_000; highest = Math.ceil(highest * 1.07)) {
    const scale = scaleOf(highest);
    const top = scale.at(-1) ?? 0;
    expect(scale.length, String(highest)).toBeLessThanOrEqual(4);
    expect(highest / top, String(highest)).toBeLessThanOrEqual(1);
    expect(highest / top, String(highest)).toBeGreaterThan(0.6);
  }
});

test('two weeks have a number below each day, longer times only below every seventh or fourteenth', () => {
  const two = daysOf(days(14), 'Today', 'en');
  expect(marks(two)).toEqual(['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', 'Today']);
  expect(two[0]).toEqual({ name: 'Friday, 2 Oct', fils: 100, mark: '2', isMinor: true });
  expect(marks(daysOf(days(30), 'Today', 'en'))).toEqual(['3 Oct', '10 Oct', '17 Oct', '24 Oct', 'Today']);
  expect(marks(daysOf(days(90), 'اليوم', 'ar'))).toHaveLength(7);
  const onPhones = (count: number) => marks(daysOf(days(count), 'Today', 'en').filter(({ isMinor }) => !isMinor));
  expect(onPhones(14)).toEqual(['3', '9', 'Today']);
  expect(onPhones(30)).toEqual(['3 Oct', '17 Oct', 'Today']);
});

test('weeks are counted back from today, the first one is shorter, and no sale is lost', () => {
  const weeks = weeksOf(
    days(90, (n) => n),
    'en',
  );
  expect(weeks).toHaveLength(13);
  expect(weeks.at(-1)?.name).toBe('24 Dec – 30 Dec');
  expect(weeks[0]).toMatchObject({ name: '2 Oct – 7 Oct', fils: 0 + 1 + 2 + 3 + 4 + 5 });
  expect(weeks.reduce((sum, { fils }) => sum + fils, 0)).toBe((89 * 90) / 2);
  expect(marks(weeks)).toEqual(['7 Oct', '18 Nov', '30 Dec']);
});

test('every bar has a name of its own', () => {
  for (const bars of [daysOf(days(90), 'Today', 'en'), weeksOf(days(90), 'ar')])
    expect(new Set(bars.map(({ name }) => name)).size).toBe(bars.length);
});
