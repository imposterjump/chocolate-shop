import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { addDays, dubaiDay } from '@/lib/dates';
import { Token } from '@/lib/order-schema';
import type { PhotoInfo } from '@/lib/photo';
import { isOver } from '@/lib/status';
import { db } from '../db';
import { expireUnpaidOrders } from '../services/payments';

const everything = {
  // As they stood in the cart: their ids are made one after the other
  items: {
    orderBy: { id: 'asc' },
    include: { extras: { orderBy: { id: 'asc' } }, product: { select: { ground: true, hasPlaque: true } } },
  },
  // Two things may happen in the same millisecond
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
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

/** An order from the day before it is due until it has arrived, also when it is late (FR-HOM-01). */
export async function getRunningOrder(token: string, now: Date): Promise<FullOrder | null> {
  const order = await getOrderByToken(token, now);
  if (!order || isOver(order.status)) return null;
  return dubaiDay(now) >= addDays(dubaiDay(order.dueFrom), -1) ? order : null;
}

/** The photos as they were when it was ordered. As long as an order shows them, nobody removes them (services/cleanup.ts). */
export async function getPhotosOf({ items }: FullOrder): Promise<Record<string, PhotoInfo>> {
  const keys = items.flatMap(({ imageKey }) => imageKey ?? []);
  const select = { key: true, width: true, height: true, blurDataUrl: true, isCutout: true };
  const photos = await db.productImage.findMany({ where: { key: { in: keys } }, select });
  return Object.fromEntries(photos.map((photo) => [photo.key, photo]));
}

/** Where a payment stands. OVER: the time ran out without any money. DONE: the page of the order knows the rest. */
export function paymentStep({ status, events, payments }: FullOrder): 'WAITING' | 'DECLINED' | 'OVER' | 'DONE' {
  if (status === 'AWAITING_PAYMENT') return payments.at(-1)?.status === 'FAILED' ? 'DECLINED' : 'WAITING';
  if (status !== 'CANCELLED' || payments.some(({ status }) => status === 'PAID')) return 'DONE';
  return events.findLast(({ type }) => type === 'STATUS')?.by === 'SYSTEM' ? 'OVER' : 'DONE';
}
