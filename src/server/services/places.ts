import 'server-only';
import { addDays, atDubai } from '@/lib/dates';
import type { When } from '@/lib/types';
import type { Db } from '../db';

/**
 * Locks a time until the end of the transaction, so that its last place is given once, and counts the deliveries that
 * have a place there. Pickups need none (BR-31). Null when the owner has removed that time.
 */
export async function lockTime(tx: Db, { day, windowId }: When) {
  const [window] = await tx.$queryRaw<{ maxOrders: number | null }[]>`
    SELECT "maxOrders" FROM "TimeWindow" WHERE id = ${windowId} FOR NO KEY UPDATE`;
  if (!window) return null;
  const booked = await tx.order.count({
    where: {
      windowId,
      branchId: null,
      status: { not: 'CANCELLED' },
      dueFrom: { gte: atDubai(day, 0), lt: atDubai(addDays(day, 1), 0) },
    },
  });
  return { booked, max: window.maxOrders ?? Number.POSITIVE_INFINITY };
}
