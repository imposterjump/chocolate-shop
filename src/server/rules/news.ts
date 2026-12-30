import 'server-only';
import type { Order, OrderEvent, Payment } from '@/generated/prisma/client';

type Facts = Pick<Order, 'status' | 'branchId' | 'dueUntil' | 'timeChangedAt' | 'paymentExpiresAt'> & {
  events: Pick<OrderEvent, 'type' | 'by' | 'createdAt'>[];
  payments: Pick<Payment, 'status'>[];
};

const THANKS_FOR = 10 * 60_000;

/** What the page of an order tells below its state: one thing, or nothing if the state says it all (PAGES 3.7). */
export function newsOf(order: Facts, now: Date) {
  const { status, branchId, dueUntil, timeChangedAt, paymentExpiresAt } = order;
  const last = order.events.findLast(({ type }) => type === 'STATUS');
  // It may still wait after its time, as long as the gateway does not answer (services/payments.ts)
  if (status === 'AWAITING_PAYMENT') return paymentExpiresAt && paymentExpiresAt > now ? 'finishUntil' : 'over';
  if (status === 'DELIVERED') return 'delivered';
  if (status === 'CANCELLED') {
    const isBySystem = last?.by === 'SYSTEM';
    if (order.payments.some(({ status }) => status === 'PAID')) return isBySystem ? 'paidTooLate' : 'cancelledPaid';
    if (order.payments.some(({ status }) => status === 'REFUNDED')) return 'refunded';
    return isBySystem ? 'over' : 'nothingToPay';
  }
  // Never a time that has passed as if it were still coming (FR-ORD-08). What waits in the branch is not late
  if (dueUntil <= now) return branchId && status === 'OUT_FOR_DELIVERY' ? null : 'late';
  if (timeChangedAt) return 'timeChanged';
  const isJustPlaced = status === 'NEW' && last && last.by !== 'TEAM' && +now - +last.createdAt < THANKS_FOR;
  return isJustPlaced ? 'thanks' : 'arrives';
}

/** Where a payment stands. OVER: the time ran out without any money. DONE: the page of the order knows the rest. */
export function paymentStep(order: Facts): 'WAITING' | 'DECLINED' | 'OVER' | 'DONE' {
  const { status, events, payments } = order;
  if (status === 'AWAITING_PAYMENT') return payments.at(-1)?.status === 'FAILED' ? 'DECLINED' : 'WAITING';
  if (status !== 'CANCELLED' || payments.some(({ status }) => status === 'PAID' || status === 'REFUNDED'))
    return 'DONE';
  return events.findLast(({ type }) => type === 'STATUS')?.by === 'SYSTEM' ? 'OVER' : 'DONE';
}

type Paid = Pick<Order, 'totalFils' | 'paymentMethod' | 'paymentStatus' | 'branchId'>;
/** How it is paid, for the page of the order, the receipt and the emails. Null: there is nothing to pay. */
export function payWord({ totalFils, paymentMethod, paymentStatus, branchId }: Paid) {
  if (totalFils === 0) return null;
  if (paymentMethod === 'CARD') return paymentStatus === 'PAID' ? 'card' : 'open';
  return branchId ? 'cashPickup' : 'cash';
}
