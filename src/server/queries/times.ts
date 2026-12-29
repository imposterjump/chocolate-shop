import 'server-only';
import { addDays, atDubai, dayFromDb, dubaiDay } from '@/lib/dates';
import { DAYS_AHEAD } from '@/lib/limits';
import type { Times } from '@/lib/types';
import { db } from '../db';
import { listTimes } from '../rules/times';
import { getBranches, getSettings } from './settings';

/** The times of a day at which somebody comes, as the owner has set them. */
export const getWindows = () => db.timeWindow.findMany();

/** Every time for an order that is placed now, the same at every branch. Without `pickup` no branch is open for it (BR-31). */
export async function getTimes(now: Date): Promise<{ delivery: Times; pickup: Times | null }> {
  const today = dubaiDay(now);
  const [settings, branches, windows, orders] = await Promise.all([
    getSettings(),
    getBranches(),
    getWindows(),
    db.order.groupBy({
      by: ['windowId', 'dueFrom'],
      where: {
        branchId: null,
        status: { not: 'CANCELLED' },
        dueFrom: { gte: atDubai(today, 0), lt: atDubai(addDays(today, DAYS_AHEAD + 1), 0) },
      },
      _count: true,
    }),
  ]);
  const booked: Record<string, number> = {};
  for (const { windowId, dueFrom, _count } of orders) {
    const key = `${dubaiDay(dueFrom)} ${windowId}`; // two moments of one day, if the owner has moved this time meanwhile
    booked[key] = (booked[key] ?? 0) + _count;
  }

  const closedDays = settings.closedDays.map(dayFromDb);
  const withoutLimit = windows.map((window) => ({ ...window, maxOrders: null })); // a branch is never full
  return {
    delivery: listTimes({ windows, closedDays, hoursAhead: settings.deliveryHoursAhead, booked, now }),
    pickup: branches.length
      ? listTimes({ windows: withoutLimit, closedDays, hoursAhead: settings.pickupHoursAhead, booked: {}, now })
      : null,
  };
}
