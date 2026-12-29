import 'server-only';
import { z } from 'zod';
import { ok } from '@/lib/result';
import type { Database } from '../db';
import { correct } from '../rules/stock';
import { count, itemId } from './items';

const DAY = 24 * 60 * 60_000;

/** The numbers that somebody has changed on the stock page. */
export const StockInput = z.object({
  key: z.string().min(1).max(60), // of this one save. If no answer comes, the same is sent again with the same key
  rows: z
    .array(z.object({ id: itemId, seen: z.int().min(0), wanted: count }))
    .min(1)
    .max(100),
});

/**
 * All of them at once, and each key only once: a save that is in already changes nothing. The answer has no row for a
 * chocolate that was removed meanwhile. With raw SQL, because Prisma would change "updatedAt" too, and then the editor
 * would refuse to save (ARCHITECTURE 7.6).
 */
export const adjustStock = (db: Database, { key, rows }: z.output<typeof StockInput>, now: Date) =>
  db.$transaction(async (tx) => {
    // Written together with the numbers, or not at all. The second of two at once waits here for the first
    const used = { key: `stock ${key}`, count: 1, resetAt: new Date(now.getTime() + 30 * DAY) };
    const { count: isNew } = await tx.rateLimitBucket.createMany({ data: used, skipDuplicates: true });
    // Orders lock their items in the same order, see ARCHITECTURE 7.4
    const found = await tx.$queryRaw<{ id: string; stock: number }[]>`
      SELECT id, stock FROM "Product" WHERE id = ANY(${rows.map(({ id }) => id)}) AND "archivedAt" IS NULL
      ORDER BY id FOR NO KEY UPDATE`;
    const there = new Map(found.map(({ id, stock }) => [id, stock]));
    const saved = rows.flatMap(({ id, seen, wanted }) => {
      const stock = there.get(id);
      if (stock === undefined) return [];
      return [{ id, ...(isNew ? correct(stock, { seen, wanted }) : { stock, sold: 0 }) }];
    });
    for (const { id, stock } of saved) await tx.$executeRaw`UPDATE "Product" SET stock = ${stock} WHERE id = ${id}`;
    return ok(saved);
  });
