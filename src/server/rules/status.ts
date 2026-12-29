import 'server-only';
import type { OrderStatus } from '@/generated/prisma/enums';
import { STEPS, stepOf } from '@/lib/status';
import type { OrderFacts, StatusEffects } from '@/lib/types';

/** What the large button of an order offers. */
export const nextStatus = (status: OrderStatus): OrderStatus | null =>
  stepOf(status) < 0 ? null : (STEPS[stepOf(status) + 1] ?? null);

/** What changing the status brings with it. The team may move an order to any status, also backwards (BR-15). */
export function effectsOf({ status: from, paymentMethod, paymentStatus, isLate }: OrderFacts, to: OrderStatus) {
  if (to === from || to === 'AWAITING_PAYMENT') throw new Error(`An order never goes from ${from} to ${to}`);
  const isCancelled = to === 'CANCELLED';
  const isTakenOn = !isCancelled && stepOf(from) < 0; // it was cancelled, or waited for its payment
  const isForward = !isTakenOn && stepOf(to) > stepOf(from);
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
