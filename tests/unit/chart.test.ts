import { expect, test } from 'vitest';
import { barsOf, changeOf, scaleOf, weeksOf } from '@/lib/chart';
import { addDays } from '@/lib/dates';

const FIRST = '2026-10-02';
const days = (count: number, filsOf = (_: number) => 100) =>
  Array.from({ length: count }, (_, n) => ({ at: addDays(FIRST, n), fils: filsOf(n) }));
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

const DAY = { now: 'Now', today: 'Today' };
const plain = (text = '') => text.replace(/\s/g, ' '); // "9 am" never breaks
const daily = (count: number) => barsOf('day', days(count), DAY, 'en');
const onPhones = (bars: ReturnType<typeof barsOf>) => marks(bars.filter(({ from }) => from !== 'wide'));

test('a week has the name of each day, two weeks its number, longer times a date below every seventh or fourteenth', () => {
  expect(marks(daily(7))).toEqual(['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Today']);
  expect(onPhones(daily(7))).toHaveLength(7);
  expect(marks(daily(7).filter(({ from }) => !from))).toEqual(['Fri', 'Sun', 'Tue', 'Today']); // on the smallest ones
  expect(daily(7)[0]).toEqual({ name: 'Friday, 2 Oct', fils: 100, mark: 'Fri' });
  const arabic = marks(barsOf('day', days(7), { now: 'الآن', today: 'اليوم' }, 'ar'));
  expect(arabic).toEqual(['جمعة', 'سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'اليوم']);
  expect(marks(daily(14)).slice(0, 3)).toEqual(['2', '3', '4']);
  expect(onPhones(daily(14))).toEqual(['3', '9', 'Today']);
  expect(marks(daily(30))).toEqual(['3 Oct', '10 Oct', '17 Oct', '24 Oct', 'Today']);
  expect(onPhones(daily(30))).toEqual(['3 Oct', '17 Oct', 'Today']);
  expect(marks(barsOf('day', days(90), { now: 'الآن', today: 'اليوم' }, 'ar'))).toHaveLength(7);
});

test('today has a bar for each hour that has begun', () => {
  const until = (hour: number) =>
    Array.from({ length: hour + 1 }, (_, n) => ({ at: String(n).padStart(2, '0'), fils: n }));
  const bars = barsOf('hour', until(23), DAY, 'en');
  expect([bars[9]?.name, bars[23]?.name].map(plain)).toEqual(['9 am – 10 am', '11 pm – 12 am']);
  expect(bars[9]?.fils).toBe(9);
  expect(marks(bars).map(plain)).toEqual(['5 am', '11 am', '5 pm', 'Now']);
  expect(marks(barsOf('hour', until(8), DAY, 'en')).map(plain)).toEqual(['2 am', '5 am', 'Now']);
  expect(marks(barsOf('hour', until(0), DAY, 'en'))).toEqual(['Now']); // midnight
});

test('months have their names, and after a year only the years stand there', () => {
  const since = (count: number) => {
    const at = (n: number) => `${2024 + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
    return barsOf(
      'month',
      Array.from({ length: count }, (_, n) => ({ at: at(n), fils: n })),
      DAY,
      'en',
    );
  };
  expect(marks(since(4))).toEqual(['Jan', 'Feb', 'Mar', 'Apr']);
  expect(since(4)[0]?.name).toBe('January 2024');
  expect(marks(since(12))).toHaveLength(12);
  expect(onPhones(since(12))).toEqual(['Mar', 'Jun', 'Sept', 'Dec']);
  expect(marks(since(24))).toEqual(['2024', '2025']);
  expect(since(24).at(-1)?.name).toBe('December 2025');
  for (let count = 13; count <= 120; count++) {
    const bars = since(count);
    expect(onPhones(bars)).toEqual(marks(bars));
    expect(marks(bars).length).toBeLessThanOrEqual(5); // also after ten years
  }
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
  for (const bars of [daily(90), weeksOf(days(90), 'ar')])
    expect(new Set(bars.map(({ name }) => name)).size).toBe(bars.length);
});

test.each([
  [191, 100, 'more', 91],
  [50, 100, 'less', 50],
  [1, 1000, 'less', 100],
  [100, 100, 'same', 0],
  [100_300, 100_000, 'same', 0], // not "0% more"
])('%i after %i is %s', (fils, before, way, percent) => {
  expect(changeOf(fils, before)).toEqual({ way, percent });
});

test('without any sale now or before there is nothing to compare', () => {
  for (const [fils, before] of [
    [100, 0],
    [0, 100],
    [0, 0],
  ] as const)
    expect(changeOf(fils, before)).toBeUndefined();
});
