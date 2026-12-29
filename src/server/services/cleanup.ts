import 'server-only';
import type { Db } from '../db';
import { storage } from '../storage';

const DAY = 24 * 60 * 60_000;
const before = (now: Date, days: number) => new Date(now.getTime() - days * DAY);

/** Uploaded photos that no chocolate has got within a day. The photo of an order that was placed stays for ever. */
export async function removeLostPhotos(db: Db, now: Date) {
  const lost = await db.$queryRaw<{ id: string; key: string }[]>`
    SELECT id, key FROM "ProductImage" photo WHERE "productId" IS NULL AND "createdAt" < ${before(now, 1)}
    AND NOT EXISTS (SELECT 1 FROM "OrderItem" WHERE "imageKey" = photo.key) LIMIT 100`;
  for (const { id, key } of lost) {
    // Somebody may save it in this very moment
    const { count } = await db.productImage.deleteMany({ where: { id, productId: null } });
    if (count > 0) await storage.remove(key);
  }
}

/** Counters whose time is over: ours, and those of the sign-in, which look back a few minutes at most. */
export async function forgetLimits(db: Db, now: Date) {
  await db.rateLimitBucket.deleteMany({ where: { resetAt: { lt: now } } });
  await db.rateLimit.deleteMany({ where: { lastRequest: { lt: before(now, 1).getTime() } } });
}

/** The devices that wanted to hear about an order, 30 days after it was finished. */
export async function forgetDevices(db: Db, now: Date) {
  const over = { lt: before(now, 30) };
  await db.pushSubscription.deleteMany({ where: { order: { OR: [{ deliveredAt: over }, { cancelledAt: over }] } } });
}
