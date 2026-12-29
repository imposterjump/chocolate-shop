import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from '@/lib/env';
import { IN_TEN_MINUTES } from '@/lib/limits';
import type { Db } from '../db';

/**
 * Counts one more. False: that was one too many. One statement, so that nobody slips through when many come at once. The
 * time runs from the first one, and the timer removes what is over.
 */
export async function takeOne(db: Db, key: string, max: number, seconds: number, now: Date) {
  const resetAt = new Date(now.getTime() + seconds * 1000);
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket" AS bucket (key, count, "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN bucket."resetAt" <= ${now} THEN 1 ELSE bucket.count + 1 END,
      "resetAt" = CASE WHEN bucket."resetAt" <= ${now} THEN excluded."resetAt" ELSE bucket."resetAt" END
    RETURNING count`;
  return row !== undefined && row.count <= max;
}

type What = keyof typeof IN_TEN_MINUTES;
/** Browser tests and a demonstration would lock themselves out. */
const maxOf = (what: What) => IN_TEN_MINUTES[what] * (env.APP_ENV === 'local' ? 100 : 1);
/** Who it is cannot be read from the table. */
const keyOf = (what: What, who: string) =>
  `${what} ${createHmac('sha256', env.BETTER_AUTH_SECRET).update(who).digest('base64url')}`;

/** Counts it for this phone, email, address or order. False: RATE_LIMITED. */
export const mayTry = (db: Db, what: What, who: string, now: Date) =>
  takeOne(db, keyOf(what, who), maxOf(what), 600, now);

/**
 * Takes one try back, where only the failed ones count. Each is counted before it is known how it ends: whoever asks
 * first and counts afterwards lets everything through that comes at once.
 */
export const giveBack = (db: Db, what: What, who: string) =>
  db.rateLimitBucket.updateMany({
    where: { key: keyOf(what, who), count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });
