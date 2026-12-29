import 'server-only';
import type { Db } from '../db';

const KEPT = 30 * 24 * 60 * 60_000;

/**
 * Does this save come for the first time? If no answer comes, the browser sends the same once more with the same key.
 * The key is written together with what is saved, or not at all. The second of two at once waits here for the first.
 */
export async function isFirst(tx: Db, key: string, now: Date) {
  const data = { key, count: 1, resetAt: new Date(now.getTime() + KEPT) };
  const { count } = await tx.rateLimitBucket.createMany({ data, skipDuplicates: true });
  return count === 1;
}
