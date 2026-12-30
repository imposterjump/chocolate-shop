import 'server-only';
import { cache } from 'react';
import type { Prisma } from '@/generated/prisma/client';
import { startOfDays } from '@/lib/dates';
import { MOST_ORDERED_DAYS } from '@/lib/limits';
import { db } from '../db';

const isInShop = { isVisible: true, archivedAt: null };
const images = {
  orderBy: { position: 'asc' },
  select: { key: true, width: true, height: true, blurDataUrl: true, isCutout: true, altEn: true, altAr: true },
} as const;
/** The first photo stands for the item in every list. */
export const cover = { ...images, take: 1 } as const;

/** The boxes of the landing page by their place, then the others, the oldest first (BR-18). */
export const inOrder: Prisma.ProductOrderByWithRelationInput[] = [
  { stagePosition: { sort: 'asc', nulls: 'last' } },
  { createdAt: 'asc' },
];

/** Everything the shop shows. */
export const getShop = cache(() =>
  db.product.findMany({
    where: isInShop,
    orderBy: inOrder,
    include: { images: cover },
  }),
);

const MINUTE = 60_000;
let asked = 0;
let mostOrdered: Promise<string | null>;

/**
 * The item sold most often in the last 30 days (BR-21), of two that are equal the older one. Remembered for 10 minutes,
 * the promise and not its answer, so that many visitors at once ask only once.
 */
export function getMostOrderedId(now = Date.now()) {
  if (now - asked < 10 * MINUTE) return mostOrdered;
  asked = now;
  mostOrdered = findMostOrdered(new Date(now));
  mostOrdered.catch(() => {
    asked = 0; // the next one tries again
  });
  return mostOrdered;
}

async function findMostOrdered(now: Date) {
  const since = startOfDays(MOST_ORDERED_DAYS, now); // the same days as on the dashboard
  const [best] = await db.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM "OrderItem" i
    JOIN "Order" o ON o.id = i."orderId"
    JOIN "Product" p ON p.id = i."productId"
    WHERE o."placedAt" >= ${since} AND o.status NOT IN ('CANCELLED', 'AWAITING_PAYMENT')
      AND p."isVisible" AND p."archivedAt" IS NULL
    GROUP BY p.id
    ORDER BY sum(i.quantity) DESC, p."createdAt"
    LIMIT 1`;
  return best?.id ?? null;
}

/** One item with all its photos. Null if it was hidden, removed or never existed. */
export const getItem = cache((slug: string) =>
  db.product.findUnique({ where: { slug, ...isInShop }, include: { images } }),
);
