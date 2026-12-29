import 'server-only';
import { type Db, db } from '../db';

type Refund = { id: string; orderId: string; number: number; amountFils: number };

/**
 * Money that arrived and has to be given back, of all orders or of one (ARCHITECTURE 7.8). One payment pays an order: the
 * oldest one with the right amount, while the order goes by card and is not cancelled. Every other one is on this list.
 */
export const listRefunds = (orderId: string | null = null, from: Db = db) => from.$queryRaw<Refund[]>`
  SELECT payment.id, "orderId", number, "amountFils" FROM "Payment" payment JOIN "Order" o ON o.id = "orderId"
  WHERE payment.status = 'PAID' AND (${orderId}::text IS NULL OR o.id = ${orderId}) AND payment.id IS DISTINCT FROM (
    SELECT one.id FROM "Payment" one
    WHERE one."orderId" = o.id AND one.status = 'PAID' AND one."amountFils" = o."totalFils"
      AND o."paymentMethod" = 'CARD' AND o.status <> 'CANCELLED'
    ORDER BY one."createdAt", one.id LIMIT 1)
  ORDER BY payment."createdAt", payment.id`;
