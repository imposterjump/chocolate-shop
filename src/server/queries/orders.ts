import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { Token } from '@/lib/order-schema';
import { db } from '../db';
import { expireUnpaidOrders } from '../services/payments';

const everything = {
  items: { include: { extras: true } },
  events: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'asc' } },
  branch: true,
} satisfies Prisma.OrderInclude;
type FullOrder = Prisma.OrderGetPayload<{ include: typeof everything }>;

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

/** Where a payment stands. OVER: the time ran out without any money. DONE: the page of the order knows the rest. */
export function paymentStep({ status, events, payments }: FullOrder): 'WAITING' | 'DECLINED' | 'OVER' | 'DONE' {
  if (status === 'AWAITING_PAYMENT') return payments.at(-1)?.status === 'FAILED' ? 'DECLINED' : 'WAITING';
  if (status !== 'CANCELLED' || payments.some(({ status }) => status === 'PAID')) return 'DONE';
  return events.findLast(({ type }) => type === 'STATUS')?.by === 'SYSTEM' ? 'OVER' : 'DONE';
}
