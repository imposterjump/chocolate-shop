import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { addDays, atDubai, dubaiDay } from '@/lib/dates';
import { Token } from '@/lib/order-schema';
import type { PhotoInfo } from '@/lib/photo';
import { isOver, whereOver } from '@/lib/status';
import { db } from '../db';
import { isThere } from '../services/customers';
import { expireUnpaidOrders } from '../services/payments';

export const everything = {
  // As they stood in the cart: their ids are made one after the other
  items: {
    orderBy: { id: 'asc' },
    include: { extras: { orderBy: { id: 'asc' } }, product: { select: { ground: true, hasPlaque: true } } },
  },
  // Two things may happen in the same millisecond. What the team notes for itself never reaches a page of the shop
  events: { where: { type: { not: 'NOTE' } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  payments: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  branch: true,
} satisfies Prisma.OrderInclude;
export type FullOrder = Prisma.OrderGetPayload<{ include: typeof everything }>;

/**
 * An order with all that belongs to it, for whoever has its link. One that has waited too long for its payment is let go
 * first: nobody may be asked to pay for boxes that are not held any more.
 */
export async function getOrderByToken(token: string, now: Date): Promise<FullOrder | null> {
  if (!Token.safeParse({ token }).success) return null; // anybody can type an address
  const read = () => db.order.findUnique({ where: { token }, include: everything });
  const order = await read();
  if (order?.status !== 'AWAITING_PAYMENT' || !order.paymentExpiresAt || order.paymentExpiresAt > now) return order;
  await expireUnpaidOrders(db, now, order.id);
  return read();
}

/** Whose orders the landing page knows: those of the account, and the last one of this browser. */
export type Known = { userId?: string; token?: string };

/** Null: nobody the shop knows, so nothing is looked for. Most visits to the landing page are like that. */
function theirs({ userId, token }: Known) {
  const OR: Prisma.OrderWhereInput[] = [];
  if (userId) OR.push({ customer: { userId } });
  if (Token.safeParse({ token }).success) OR.push({ token }); // a cookie can hold anything
  return OR.length > 0 ? { OR } : null;
}

/** The order that comes next, from the day before it is due until it has arrived, also when it is late (FR-HOM-01). */
export async function getRunningOrder(known: Known, now: Date): Promise<FullOrder | null> {
  const where = theirs(known);
  if (!where) return null;
  const isNear = { lt: atDubai(addDays(dubaiDay(now), 2), 0) };
  const next = await db.order.findFirst({
    where: { ...where, status: whereOver(false), dueFrom: isNear },
    orderBy: [{ dueFrom: 'asc' }, { id: 'asc' }],
    select: { token: true },
  });
  const order = next && (await getOrderByToken(next.token, now));
  return order && !isOver(order.status) ? order : null;
}

/** The last one that has arrived, for "Order it again" (FR-HOM-08). */
export async function getLastOrder(known: Known) {
  const where = theirs(known);
  if (!where) return null;
  return db.order.findFirst({
    where: { ...where, status: 'DELIVERED', customer: isThere }, // this browser may still know one of a deleted account
    orderBy: [{ placedAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      contactName: true,
      items: { orderBy: { id: 'asc' }, select: { quantity: true, nameEn: true, nameAr: true } },
    },
  });
}

/** The photos as they were when it was ordered. As long as an order shows them, nobody removes them (services/cleanup.ts). */
export async function getPhotosOf({ items }: Pick<FullOrder, 'items'>): Promise<Record<string, PhotoInfo>> {
  const keys = items.flatMap(({ imageKey }) => imageKey ?? []);
  const select = { key: true, width: true, height: true, blurDataUrl: true, isCutout: true };
  const photos = await db.productImage.findMany({ where: { key: { in: keys } }, select });
  return Object.fromEntries(photos.map((photo) => [photo.key, photo]));
}
