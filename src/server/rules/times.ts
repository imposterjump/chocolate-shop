import 'server-only';
import { addDays, atDubai, dubaiDay } from '@/lib/dates';
import { DAYS_AHEAD } from '@/lib/limits';
import type { Times, TimesInput, When } from '@/lib/types';

const HOUR = 3_600_000;

/**
 * Every time from today to 30 days ahead, for a delivery or for a pickup, and why one of them cannot be chosen.
 * No time begins earlier than 24 hours after ordering (BR-11), exactly 24 hours is enough.
 */
export function listTimes({ windows, closedDays, hoursAhead, booked, now }: TimesInput): Times {
  const earliest = now.getTime() + hoursAhead * HOUR;
  const inOrder = windows.toSorted((a, b) => a.startMinute - b.startMinute);
  const days = Array.from({ length: DAYS_AHEAD + 1 }, (_, n) => {
    const day = addDays(dubaiDay(now), n);
    return {
      day,
      closed: closedDays.includes(day),
      windows: inOrder.map(({ id, startMinute, endMinute, maxOrders }) => {
        const from = atDubai(day, startMinute);
        const isFull = maxOrders !== null && (booked[`${day} ${id}`] ?? 0) >= maxOrders;
        const reason = from.getTime() < earliest ? ('TOO_SOON' as const) : isFull ? ('FULL' as const) : undefined;
        return { id, from, until: atDubai(day, endMinute), reason };
      }),
    };
  });

  const all = days.flatMap(({ day, closed, windows }) => windows.map((window) => ({ day, closed, ...window })));
  const first = all.find(({ closed, reason }) => !closed && !reason);
  return { days, first: first ? { day: first.day, windowId: first.id, from: first.from, until: first.until } : null };
}

/** Whether an order can be placed at all: the shop takes orders, and there is a day for a delivery or a pickup. */
export const isOpen = (
  { acceptingOrders }: { acceptingOrders: boolean },
  { delivery, pickup }: { delivery: Times; pickup?: Times | null },
) => acceptingOrders && Boolean(delivery.first || pickup?.first);

/** The time that somebody has chosen, with its two moments. */
export const findTime = (times: Times, { day, windowId }: When) => {
  const date = times.days.find((one) => one.day === day);
  const window = date?.windows.find(({ id }) => id === windowId);
  return date && window && { closed: date.closed, ...window };
};

/** Whether a customer may still have this time. Asked when the order is placed, with the clock of the server. */
export function checkTime(times: Times, when: When): 'SLOT_UNAVAILABLE' | 'SLOT_FULL' | 'SLOT_TOO_SOON' | null {
  const time = findTime(times, when);
  if (!time || time.closed) return 'SLOT_UNAVAILABLE';
  return time.reason ? `SLOT_${time.reason}` : null;
}

/** The team may choose every time that is not over yet. Too soon, full and closed are only a hint for it. */
export const teamMayChoose = (times: Times, when: When, now: Date): boolean => {
  const time = findTime(times, when);
  return time !== undefined && time.until > now;
};

/** The hours in which somebody comes, without the borders between the times: 10-13, 13-16 and 18-22 is 10-16 and 18-22. */
export function openHours(windows: Pick<TimesInput['windows'][number], 'startMinute' | 'endMinute'>[]) {
  const hours: { from: number; until: number }[] = [];
  for (const { startMinute, endMinute } of windows.toSorted((a, b) => a.startMinute - b.startMinute)) {
    const last = hours.at(-1);
    if (last?.until === startMinute) last.until = endMinute;
    else hours.push({ from: startMinute, until: endMinute });
  }
  return hours;
}
