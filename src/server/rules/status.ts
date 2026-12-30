import 'server-only';
import type { OrderStatus } from '@/generated/prisma/enums';
import { STEPS, stepOf } from '@/lib/status';
import type { OrderFacts, StatusEffects } from '@/lib/types';

/** What the large button of an order offers. */
export const nextStatus = (status: OrderStatus): OrderStatus | null =>
  stepOf(status) < 0 ? null : (STEPS[stepOf(status) + 1] ?? null);

/**
 * The team may move an order to any status, also backwards (BR-15). Waiting for payment belongs to the payment, and what
 * was delivered goes back a step before it can be cancelled (FR-AOR-12).
 */
export const mayGo = (from: OrderStatus, to: OrderStatus) =>
  to !== from && to !== 'AWAITING_PAYMENT' && !(from === 'DELIVERED' && to === 'CANCELLED');

/** What changing the status brings with it. */
export function effectsOf({ status: from, paymentMethod, paymentStatus, isTimeOver }: OrderFacts, to: OrderStatus) {
  if (!mayGo(from, to)) throw new Error(`An order never goes from ${from} to ${to}`);
  const isCancelled = to === 'CANCELLED';
  const isTakenOn = !isCancelled && stepOf(from) < 0; // it was cancelled, or waited for its payment
  const isBack = !isCancelled && !isTakenOn && stepOf(to) < stepOf(from);

  const becomesCash = isTakenOn && paymentMethod === 'CARD' && paymentStatus !== 'PAID'; // BR-29
  const isCash = paymentMethod === 'CASH' || becomesCash;
  const isPaidNow = isCash && to === 'DELIVERED';
  const isOpenAgain = isCash && (isTakenOn || from === 'DELIVERED');
  return {
    stock: isCancelled ? 'GIVE_BACK' : from === 'CANCELLED' ? 'TAKE' : null,
    payment: isPaidNow ? 'PAID' : isOpenAgain ? 'UNPAID' : null,
    becomesCash,
    needsNewTime: isTakenOn ? isTimeOver && to !== 'DELIVERED' : isBack && from !== 'PREPARING',
  } satisfies StatusEffects;
}
