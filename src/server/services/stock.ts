import 'server-only';
import { z } from 'zod';
import type { Locale } from '@/i18n/routing';
import { nameIn } from '@/lib/item';
import { type Failure, ok } from '@/lib/result';
import { id } from '@/lib/text';
import type { Database, Db } from '../db';
import { correct } from '../rules/stock';
import { count } from './items';
import { isFirst } from './once';

/** The numbers that somebody has changed on the stock page. */
export const StockInput = z.object({
  key: id, // of this one save, see once.ts
  rows: z
    .array(z.object({ id, seen: z.int().min(0), wanted: count }))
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
    const isNew = await isFirst(tx, `stock ${key}`, now);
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

type Need = { productId: string | null; quantity: number }; // null in an old order whose item is gone for good
type Row = { id: string; stock: number; nameEn: string; nameAr: string; isGone: boolean };

/** Two lines may hold the same item. */
function addUp(needs: Need[]) {
  const wanted = new Map<string, number>();
  for (const { productId, quantity } of needs) {
    if (productId) wanted.set(productId, (wanted.get(productId) ?? 0) + quantity);
  }
  return wanted;
}

/**
 * Takes the boxes of an order, all or none, and says what is missing. The database sorts what it locks, here and everywhere
 * else: it may sort ids in another way than JavaScript, and two orders that lock in different ways would wait for each
 * other for ever.
 */
export async function takeStock(tx: Db, needs: Need[], locale: Locale): Promise<Failure | null> {
  const wanted = addUp(needs);
  const rows = await tx.$queryRaw<Row[]>`
    SELECT id, stock, "nameEn", "nameAr", "archivedAt" IS NOT NULL AS "isGone" FROM "Product"
    WHERE id = ANY(${[...wanted.keys()]}) ORDER BY id FOR NO KEY UPDATE`;
  for (const { id, stock, isGone, ...names } of rows) {
    const name = nameIn(locale, names, '');
    if (isGone) return { code: 'NOT_AVAILABLE', details: { name } };
    if (stock < (wanted.get(id) ?? 0)) return { code: 'OUT_OF_STOCK', details: { name, count: stock } };
  }
  await add(tx, wanted, -1);
  return null;
}

/** The boxes of an order that was cancelled, also those of an item that was removed meanwhile. */
export async function giveBackStock(tx: Db, needs: Need[]) {
  const back = addUp(needs);
  await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ANY(${[...back.keys()]}) ORDER BY id FOR NO KEY UPDATE`;
  await add(tx, back, 1);
}

async function add(tx: Db, boxes: Map<string, number>, sign: 1 | -1) {
  for (const [id, count] of boxes) {
    await tx.$executeRaw`UPDATE "Product" SET stock = stock + ${sign * count} WHERE id = ${id}`;
  }
}
