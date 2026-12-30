import 'server-only';
import { cache } from 'react';
import { db } from '../db';
import { cover, inOrder } from './shop';

/** Every chocolate there is. */
export const listItems = () => db.product.findMany({ orderBy: inOrder, include: { images: cover } });

/** For the stock page: also what is hidden, but nothing that was removed. */
export const listStock = () =>
  db.product.findMany({
    where: { archivedAt: null },
    orderBy: inOrder,
    select: { id: true, nameEn: true, nameAr: true, stock: true, lowStockAt: true, isVisible: true, images: cover },
  });

/** One chocolate with all its photos. Null if there is none, or if it was removed: then it is restored first. */
export const getItemToEdit = cache((id: string) =>
  db.product.findUnique({
    where: { id, archivedAt: null },
    include: { images: { orderBy: { position: 'asc' } } },
  }),
);
export type ItemToEdit = NonNullable<Awaited<ReturnType<typeof getItemToEdit>>>;

/** How often it was ordered since the beginning: boxes, and in how many orders (FR-AMN-07). */
export async function countSold(id: string) {
  const [all] = await db.$queryRaw<[{ sold: number; orders: number }]>`
    SELECT coalesce(sum(i.quantity), 0)::int AS sold, count(DISTINCT i."orderId")::int AS orders
    FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
    WHERE i."productId" = ${id} AND o.status NOT IN ('CANCELLED', 'AWAITING_PAYMENT')`;
  return all;
}

/** The chocolates that have a place on the landing page. */
export const listPlaces = () =>
  db.product.findMany({
    where: { stagePosition: { not: null } },
    select: { nameEn: true, nameAr: true, stagePosition: true },
  });
