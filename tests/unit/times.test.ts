import { describe, expect, test } from 'vitest';
import { atDubai, dubaiDay, dubaiMinute } from '@/lib/dates';
import type { TimesInput } from '@/lib/types';
import { checkTime, isOpen, listTimes, openHours, teamMayChoose } from '@/server/rules/times';

const TODAY = '2026-12-28';
const TOMORROW = '2026-12-29';
const at = (clock: string, day = TODAY) => {
  const [hour = 0, minute = 0] = clock.split(':').map(Number);
  return atDubai(day, hour * 60 + minute);
};
const time = (from: number, until: number, maxOrders: number | null = null) => ({
  id: `${from}-${until}`,
  startMinute: from * 60,
  endMinute: until * 60,
  maxOrders,
});
const DAY = [time(10, 13), time(13, 16), time(16, 19), time(19, 22)];
const times = (now: Date, more: Partial<TimesInput> = {}) =>
  listTimes({ windows: DAY, closedDays: [], hoursAhead: 24, booked: {}, now, ...more });
/** "2026-12-29 16-19" */
const first = (...input: Parameters<typeof times>) => {
  const { first } = times(...input);
  return first && `${first.day} ${first.windowId}`;
};

describe('the earliest time, never less than 24 hours after ordering (BR-11)', () => {
  test.each([
    ['0:00', `${TOMORROW} 10-13`],
    ['9:59', `${TOMORROW} 10-13`],
    ['10:00', `${TOMORROW} 10-13`], // exactly 24 hours is enough
    ['10:01', `${TOMORROW} 13-16`],
    ['14:00', `${TOMORROW} 16-19`],
    ['19:00', `${TOMORROW} 19-22`],
    ['19:01', '2026-12-30 10-13'],
    ['23:59', '2026-12-30 10-13'],
  ])('ordered at %s: %s', (clock, expected) => expect(first(at(clock))).toBe(expected));

  test('one second counts too', () => {
    expect(first(new Date(at('10:00').getTime() + 1000))).toBe(`${TOMORROW} 13-16`);
  });

  test('closed and full are skipped', () => {
    expect(first(at('14:00'), { closedDays: [TOMORROW] })).toBe('2026-12-30 10-13');
    const windows = DAY.map((one) => ({ ...one, maxOrders: 3 }));
    expect(first(at('14:00'), { windows, booked: { [`${TOMORROW} 16-19`]: 3 } })).toBe(`${TOMORROW} 19-22`);
    expect(first(at('14:00'), { windows, booked: { [`${TOMORROW} 16-19`]: 2 } })).toBe(`${TOMORROW} 16-19`);
  });

  test('the owner can change the hours', () => {
    expect(first(at('13:00'), { hoursAhead: 2 })).toBe(`${TODAY} 16-19`);
    expect(first(at('13:00'), { hoursAhead: 0 })).toBe(`${TODAY} 13-16`);
    expect(first(at('13:00'), { hoursAhead: 72 })).toBe('2026-12-31 13-16');
  });

  test('none at all', () => {
    expect(first(at('14:00'), { windows: [] })).toBeNull();
    const closedDays = times(at('14:00')).days.map(({ day }) => day);
    expect(first(at('14:00'), { closedDays })).toBeNull();
    expect(first(at('14:00'), { windows: DAY.map((one) => ({ ...one, maxOrders: 0 })) })).toBeNull();
  });

  test('over the end of the year', () => {
    expect(first(at('19:30', '2026-12-30'))).toBe('2027-01-01 10-13');
    expect(first(at('19:00', '2026-12-31'))).toBe('2027-01-01 19-22');
  });
});

describe('the list', () => {
  test('31 days from today on, times in the order of the day', () => {
    const { days } = times(at('14:00'), { windows: DAY.toReversed() });
    expect(days).toHaveLength(31);
    expect([days[0]?.day, days[30]?.day]).toEqual([TODAY, '2027-01-27']);
    expect(days[0]?.windows.map(({ id }) => id)).toEqual(['10-13', '13-16', '16-19', '19-22']);
  });

  test('today is the day in Dubai, where it can be tomorrow already', () => {
    expect(times(new Date('2026-12-28T20:00:00Z')).days[0]?.day).toBe(TOMORROW);
    expect(times(new Date('2026-12-28T19:59:59Z')).days[0]?.day).toBe(TODAY);
  });

  test('too soon comes before full, and a closed day keeps its times for the team', () => {
    const windows = DAY.map((one) => ({ ...one, maxOrders: 0 }));
    const { days } = times(at('14:00'), { windows, closedDays: [TOMORROW] });
    expect(days[1]).toMatchObject({ closed: true });
    expect(days[1]?.windows.map(({ reason }) => reason)).toEqual(['TOO_SOON', 'TOO_SOON', 'FULL', 'FULL']);
  });

  test('every time carries its two moments, and so does the first one that is possible', () => {
    const { days, first } = times(at('14:00'));
    const moments = { from: at('16:00', TOMORROW), until: at('19:00', TOMORROW) };
    expect(first).toEqual({ day: TOMORROW, windowId: '16-19', ...moments });
    expect(days[1]?.windows[2]).toEqual({ id: '16-19', ...moments });
  });

  test('a time may end at midnight', () => {
    const [today] = times(at('14:00'), { windows: [time(21, 24)] }).days;
    const until = today?.windows[0]?.until as Date;
    expect([dubaiDay(until), dubaiMinute(until)]).toEqual([TOMORROW, 0]);
  });
});

describe('whether a chosen time is still possible', () => {
  const ask = (now: Date, day: string, windowId: string, more?: Partial<TimesInput>) =>
    checkTime(times(now, more), { day, windowId });

  test('T15: 23 hours and 59 minutes are refused, exactly 24 hours are accepted', () => {
    expect(ask(at('16:01'), TOMORROW, '16-19')).toBe('SLOT_TOO_SOON');
    expect(ask(at('16:00'), TOMORROW, '16-19')).toBeNull();
  });

  test('full', () => {
    const windows = [time(16, 19, 1)];
    expect(ask(at('16:00'), TOMORROW, '16-19', { windows, booked: { [`${TOMORROW} 16-19`]: 1 } })).toBe('SLOT_FULL');
    expect(ask(at('16:01'), TOMORROW, '16-19', { windows, booked: { [`${TOMORROW} 16-19`]: 1 } })).toBe(
      'SLOT_TOO_SOON',
    );
  });

  test('yesterday, the 32nd day, a closed day, a time that does not exist', () => {
    expect(ask(at('14:00'), '2026-12-27', '16-19')).toBe('SLOT_UNAVAILABLE');
    expect(ask(at('14:00'), '2027-01-27', '16-19')).toBeNull();
    expect(ask(at('14:00'), '2027-01-28', '16-19')).toBe('SLOT_UNAVAILABLE');
    expect(ask(at('14:00'), TOMORROW, '16-19', { closedDays: [TOMORROW] })).toBe('SLOT_UNAVAILABLE');
    const full = { windows: [time(16, 19, 1)], booked: { [`${TOMORROW} 16-19`]: 1 } };
    expect(ask(at('14:00'), TOMORROW, '16-19', { closedDays: [TOMORROW], ...full })).toBe('SLOT_UNAVAILABLE');
    expect(ask(at('14:00'), TOMORROW, 'nothing')).toBe('SLOT_UNAVAILABLE');
    expect(ask(at('14:00'), 'nonsense', '16-19')).toBe('SLOT_UNAVAILABLE');
  });

  test('the team has more freedom, until the time is over', () => {
    const now = at('18:59');
    const list = times(now, { closedDays: [TODAY], windows: DAY.map((one) => ({ ...one, maxOrders: 0 })) });
    expect(teamMayChoose(list, { day: TODAY, windowId: '16-19' }, now)).toBe(true);
    expect(teamMayChoose(list, { day: TODAY, windowId: '16-19' }, at('19:00'))).toBe(false);
    expect(teamMayChoose(list, { day: TODAY, windowId: 'nothing' }, now)).toBe(false);
    expect(teamMayChoose(list, { day: '2027-01-28', windowId: '16-19' }, now)).toBe(false);
  });
});

test('an order can be placed while the shop takes orders and any day is left, for a delivery or a pickup', () => {
  const [some, none] = [times(at('14:00')), times(at('14:00'), { windows: [] })];
  const open = { acceptingOrders: true };
  expect(isOpen(open, { delivery: some, pickup: null })).toBe(true);
  expect(isOpen(open, { delivery: none, pickup: some })).toBe(true);
  expect(isOpen(open, { delivery: none, pickup: null })).toBe(false);
  expect(isOpen({ acceptingOrders: false }, { delivery: some, pickup: some })).toBe(false);
});

test('the hours on "About us": times that follow each other are one, a break stays a break', () => {
  const hours = (windows: ReturnType<typeof time>[]) =>
    openHours(windows).map(({ from, until }) => [from / 60, until / 60]);
  expect(hours(DAY)).toEqual([[10, 22]]);
  expect(hours([time(18, 22), time(10, 13), time(13, 16)])).toEqual([
    [10, 16],
    [18, 22],
  ]);
  expect(hours([])).toEqual([]);
});
