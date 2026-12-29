import 'server-only';
import type { PricingInput, Totals } from '@/lib/types';

/** What an order costs. The cart, the checkout and the order itself all ask here (BR-02 to BR-07). Whole fils. */
export function calculateTotals(input: PricingInput): Totals {
  const { lines, code, freeDeliveryFromItems, vatRateBps } = input;
  const itemCount = lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const subtotalFils = lines.reduce((sum, line) => sum + line.quantity * (line.unitFils + line.extrasFils), 0);
  const discountFils = code ? Math.min(discountOf(code, subtotalFils), subtotalFils) : 0;
  const isFree = itemCount === 0 || itemCount >= freeDeliveryFromItems;
  const deliveryFeeFils = isFree ? 0 : input.deliveryFeeFils;
  const totalFils = subtotalFils - discountFils + deliveryFeeFils;
  return {
    itemCount,
    subtotalFils,
    discountFils,
    deliveryFeeFils,
    totalFils,
    vatFils: Math.round((totalFils * vatRateBps) / (10_000 + vatRateBps)), // it is inside the total, BR-07
    itemsUntilFree: deliveryFeeFils === 0 ? 0 : freeDeliveryFromItems - itemCount,
  };
}

/** Percentages are rounded to the smallest coin of 25 fils, halves up (BR-05). */
function discountOf({ type, value, maxDiscountFils }: NonNullable<PricingInput['code']>, subtotalFils: number) {
  if (type === 'FIXED') return value;
  return Math.min(Math.round((subtotalFils * value) / 100 / 25) * 25, maxDiscountFils ?? Number.POSITIVE_INFINITY);
}
