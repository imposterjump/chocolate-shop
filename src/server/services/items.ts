import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Allergen, Ground } from '@/generated/prisma/enums';
import { missingIn } from '@/lib/item';
import { ID } from '@/lib/key';
import { PHOTOS_MAX, PRICE_MAX, STAGE_PLACES, STOCK_MAX, TEXT } from '@/lib/limits';
import { isCoin } from '@/lib/money';
import { ok, Refusal, settle } from '@/lib/result';
import { slugify } from '@/lib/slug';
import { text } from '@/lib/text';
import type { Database, Db } from '../db';
import { correct } from '../rules/stock';
import { isFirst } from './once';

export const itemId = z.string().regex(ID);
export const stagePlace = z.int().min(1).max(STAGE_PLACES).nullable();
export const price = z.int().min(0).max(PRICE_MAX).refine(isCoin);
export const count = z.int().min(0).max(STOCK_MAX);

/** What the editor sends. The browser says earlier what is wrong, but only this decides. */
export const ItemInput = z
  .object({
    key: itemId, // of this one save, see once.ts. A new one keeps it as its id
    saved: z.object({ id: itemId, updatedAt: z.date() }).nullable(), // which version was open. Null: a new one
    nameEn: text(TEXT.itemName),
    nameAr: text(TEXT.itemName),
    descriptionEn: text(TEXT.sentence),
    descriptionAr: text(TEXT.sentence),
    slug: text(TEXT.itemName).transform(slugify),
    ground: z.enum(Ground),
    hasPlaque: z.boolean(),
    isVisible: z.boolean(),
    stagePosition: stagePlace,
    allergens: z.array(z.enum(Allergen)).max(Object.keys(Allergen).length),
    shelfLifeWeeks: z.int().min(1).max(99).nullable(),
    priceFils: price, // 0: no price yet
    compareAtFils: price.nullable(),
    seen: z.int().min(0), // the stock that was shown, and the one that was typed
    wanted: count,
    lowStockAt: count,
    photos: z.array(z.object({ id: itemId, altEn: text(TEXT.alt), altAr: text(TEXT.alt) })).max(PHOTOS_MAX),
  })
  .refine((item) => item.compareAtFils === null || item.compareAtFils > item.priceFils, { path: ['compareAtFils'] })
  .refine((item) => !item.isVisible || missingIn(item).length === 0, { path: ['isVisible'] });
export type ItemInput = z.output<typeof ItemInput>;

type Row = {
  id: string;
  stock: number;
  stagePosition: number | null;
  publishedAt: Date | null;
  archivedAt: Date | null;
  updatedAt: Date;
};

/** Everything of the editor at once, or nothing. */
export const saveItem = (db: Database, input: ItemInput, now: Date) =>
  settle(() =>
    db.$transaction(async (tx) => {
      // One save after the other, so that two never take the same address or the same place
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('save an item'))`;
      const { key, saved, photos, seen, wanted, slug, stagePosition, ...fields } = input;
      if (!(await isFirst(tx, `item ${key}`, now))) {
        const { id, stock } = await tx.product.findUniqueOrThrow({ where: { id: saved?.id ?? key } });
        return { id, stock, sold: 0 };
      }

      // The item, and the one whose place it takes. Orders lock their items in the same order, see ARCHITECTURE 7.4
      const rows = await tx.$queryRaw<Row[]>`
        SELECT id, stock, "stagePosition", "publishedAt", "archivedAt", "updatedAt" FROM "Product"
        WHERE id = ${saved?.id ?? ''} OR "stagePosition" = ${stagePosition}
        ORDER BY id FOR NO KEY UPDATE`;
      const before = rows.find((row) => row.id === saved?.id);
      const other = rows.find((row) => row !== before);
      if (saved && (!before || before.archivedAt)) throw new Refusal({ code: 'NOT_FOUND' });
      if (before && before.updatedAt.getTime() !== saved?.updatedAt.getTime()) {
        throw new Refusal({ code: 'CHANGED_MEANWHILE', details: { time: before.updatedAt.toISOString() } });
      }

      const { stock, sold } = correct(before?.stock ?? 0, { seen, wanted });
      const data = {
        ...fields,
        stock,
        publishedAt: before?.publishedAt ?? (fields.isVisible ? now : null),
      };
      const { id } = before
        ? await tx.product.update({ where: { id: before.id }, data })
        : await tx.product.create({ data: { ...data, id: key, slug: randomUUID() } });
      await placePhotos(tx, id, photos);

      // Last, because these two lock the rows harder. A place is unique, so it is emptied before it is given
      if (other) await tx.product.update({ where: { id: other.id }, data: { stagePosition: null } });
      const own = { slug: await freeSlug(tx, id, slug), stagePosition };
      await tx.product.update({ where: { id }, data: own });
      if (other && before?.stagePosition) {
        await tx.product.update({ where: { id: other.id }, data: { stagePosition: before.stagePosition } });
      }
      return { id, stock, sold };
    }),
  );

/** In this order, the first is the cover. The others are let go, their files are removed later (P3A-05). */
async function placePhotos(tx: Db, productId: string, photos: ItemInput['photos']) {
  const kept = photos.map(({ id }) => id);
  await tx.productImage.updateMany({ where: { productId, id: { notIn: kept } }, data: { productId: null } });
  const gone: string[] = [];
  for (const [position, { id, ...texts }] of photos.entries()) {
    const { count } = await tx.productImage.updateMany({
      where: { id, OR: [{ productId }, { productId: null }] }, // never one of another item
      data: { productId, position, ...texts },
    });
    if (count === 0) gone.push(id);
  }
  // The page was open for more than a day before "Save", and the timer has tidied up
  if (gone.length > 0)
    throw new Refusal({ code: 'PHOTOS_GONE', field: gone.join(' '), details: { count: gone.length } });
}

/** "the-rose-box", and if another one has it already "the-rose-box-2". */
async function freeSlug(tx: Db, id: string, wanted: string) {
  const base = wanted.slice(0, TEXT.itemName - 4); // room for the number
  const others = await tx.product.findMany({
    where: { id: { not: id }, slug: { startsWith: base } },
    select: { slug: true },
  });
  const taken = new Set(others.map(({ slug }) => slug));
  let slug = wanted;
  for (let number = 2; taken.has(slug); number++) slug = slugify(`${base}-${number}`);
  return slug;
}

/** Out of the shop. It stays in old orders, and its place on the landing page is free for another one. */
export async function removeItem(db: Db, id: string, now: Date) {
  const data = { archivedAt: now, isVisible: false, stagePosition: null };
  await db.product.updateMany({ where: { id, archivedAt: null }, data });
  return ok(undefined);
}

/**
 * Back again. From the list of what was removed it returns hidden and without a place. "Undo" right after the removal
 * brings back both, the place only if nobody has taken it.
 */
export async function restoreItem(db: Db, item: { id: string; isVisible: boolean; stagePosition: number | null }) {
  const { id, isVisible, stagePosition } = item;
  const isTaken = stagePosition !== null && (await db.product.count({ where: { stagePosition } })) > 0;
  const data = { archivedAt: null, isVisible, stagePosition: isTaken ? null : stagePosition };
  await db.product.updateMany({ where: { id, archivedAt: { not: null } }, data });
  return ok(undefined);
}
