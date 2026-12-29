import 'server-only';
import type { DiscountCode } from '@/generated/prisma/client';
import { dubaiDay } from '@/lib/dates';
import { latinDigits } from '@/lib/digits';
import type { Failure } from '@/lib/result';

export type CodeFacts = Pick<
  DiscountCode,
  'isActive' | 'startsAt' | 'endsAt' | 'assignedOnly' | 'usageLimit' | 'perCustomerLimit' | 'minSubtotalFils'
>;
type OrderOfCode = {
  subtotalFils: number;
  used: number; // by orders that are not cancelled
  usedByCustomer: number;
  isAssigned: boolean; // to the account of this customer
  now: Date;
};

/** Why a code does not count for this order, the first reason that applies, or null. A date is a day in Dubai. */
export function checkCode(code: CodeFacts, order: OrderOfCode): Failure | null {
  const { subtotalFils, used, usedByCustomer, isAssigned, now } = order;
  if (!code.isActive) return { code: 'CODE_UNKNOWN' };
  if (code.startsAt && now < code.startsAt) {
    return { code: 'CODE_NOT_STARTED', details: { date: dubaiDay(code.startsAt) } };
  }
  if (code.endsAt && now > code.endsAt) return { code: 'CODE_EXPIRED', details: { date: dubaiDay(code.endsAt) } };
  if (code.assignedOnly && !isAssigned) return { code: 'CODE_NOT_YOURS' };
  if (code.usageLimit !== null && used >= code.usageLimit) return { code: 'CODE_LIMIT' };
  if (usedByCustomer >= code.perCustomerLimit) return { code: 'CODE_USED' };
  const missingFils = code.minSubtotalFils - subtotalFils;
  if (missingFils > 0) {
    return { code: 'CODE_MIN_SUBTOTAL', details: { minFils: code.minSubtotalFils, missingFils } };
  }
  return null;
}

/** As it is stored. A code copied from a message in Arabic brings invisible direction marks along (\p{Cf}). */
export const cleanCode = (text: string) =>
  latinDigits(text)
    .replace(/[\s\p{Cf}]/gu, '')
    .toUpperCase();
