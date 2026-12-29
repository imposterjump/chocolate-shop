import 'server-only';
import type { OrderStatus } from '@/generated/prisma/enums';
import type { OrderFacts, StatusEffects } from '@/lib/types';

const STEPS: OrderStatus[] = ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

/** What the large button of an order offers. */
export const nextStatus = (status: OrderStatus): OrderStatus | null =>
  STEPS.includes(status) ? (STEPS[STEPS.indexOf(status) + 1] ?? null) : null;

/** What changing the status brings with it. The team may move an order to any status, also backwards (BR-15). */
export function effectsOf({ status: from, paymentMethod, paymentStatus, isLate }: OrderFacts, to: OrderStatus) {
  if (to === from || to === 'AWAITING_PAYMENT') throw new Error(`An order never goes from ${from} to ${to}`);
  const isCancelled = to === 'CANCELLED';
  const isTakenOn = !isCancelled && !STEPS.includes(from); // it was cancelled, or waited for its payment
  const isForward = !isTakenOn && STEPS.indexOf(to) > STEPS.indexOf(from);
  const isCorrection = !isCancelled && !isForward;

  const becomesCash = isTakenOn && paymentMethod === 'CARD' && paymentStatus !== 'PAID'; // BR-29
  const isCash = paymentMethod === 'CASH' || becomesCash;
  const isPaidNow = isCash && to === 'DELIVERED';
  const isOpenAgain = isCash && (isTakenOn || from === 'DELIVERED');
  return {
    stock: isCancelled ? 'GIVE_BACK' : from === 'CANCELLED' ? 'TAKE' : null,
    payment: isPaidNow ? 'PAID' : isOpenAgain ? 'UNPAID' : null,
    becomesCash,
    needsNewTime: isTakenOn ? isLate && to !== 'DELIVERED' : isCorrection && from !== 'PREPARING',
    tellByDefault: isCancelled || (isForward && to !== 'PREPARING'), // there is no message for "being prepared"
  } satisfies StatusEffects;
}
