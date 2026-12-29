import { describe, expect, test } from 'vitest';
import type { PricingInput } from '@/lib/types';
import { calculateTotals } from '@/server/rules/totals';

const dirhams = (amount: number) => Math.round(amount * 100);
const box = (quantity: number, price: number, extras = 0) => ({
  quantity,
  unitFils: dirhams(price),
  extrasFils: dirhams(extras),
});
const DELIVERED = { deliveryFeeFils: 3000, freeDeliveryFromItems: 4, vatRateBps: 500 };
const PICKED_UP = { ...DELIVERED, deliveryFeeFils: 0 };
const percent = (value: number, max?: number) => ({
  type: 'PERCENT' as const,
  value,
  maxDiscountFils: max === undefined ? null : dirhams(max),
});
const off = (amount: number) => ({ type: 'FIXED' as const, value: dirhams(amount), maxDiscountFils: null });

/** Items, subtotal, discount, delivery, total and VAT, as they stand in the table of REQUIREMENTS 2. */
const row = (input: PricingInput) => {
  const { itemCount, subtotalFils, discountFils, deliveryFeeFils, totalFils, vatFils } = calculateTotals(input);
  const amounts = [subtotalFils, discountFils, deliveryFeeFils, totalFils, vatFils];
  return [itemCount, ...amounts.map((fils) => (fils / 100).toFixed(2))].join(' | ');
};

const EVENING = box(1, 165, 18); // with a ribbon at 10 and a card at 8
describe('the worked examples of REQUIREMENTS 2', () => {
  test.each<[string, PricingInput, string]>([
    ['4 × Pistachio at 135', { ...DELIVERED, lines: [box(4, 135)] }, '4 | 540.00 | 0.00 | 0.00 | 540.00 | 25.71'],
    ['3 × Pistachio at 135', { ...DELIVERED, lines: [box(3, 135)] }, '3 | 405.00 | 0.00 | 30.00 | 435.00 | 20.71'],
    ['1 × Evening Box at 165', { ...DELIVERED, lines: [box(1, 165)] }, '1 | 165.00 | 0.00 | 30.00 | 195.00 | 9.29'],
    [
      'The same, picked up at the branch',
      { ...PICKED_UP, lines: [box(1, 165)] },
      '1 | 165.00 | 0.00 | 0.00 | 165.00 | 7.86',
    ],
    [
      '1 × Evening Box at 165 with a ribbon at 10 and a card at 8, and 1 × Raspberry at 140',
      { ...DELIVERED, lines: [EVENING, box(1, 140)] },
      '2 | 323.00 | 0.00 | 30.00 | 353.00 | 16.81',
    ],
    [
      'The same with WELCOME10 (10%: 32.30, rounded to 32.25)',
      { ...DELIVERED, lines: [EVENING, box(1, 140)], code: percent(10) },
      '2 | 323.00 | 32.25 | 30.00 | 320.75 | 15.27',
    ],
    [
      '2 × Rose Box at 155 with EVENING25 (25 off)',
      { ...DELIVERED, lines: [box(2, 155)], code: off(25) },
      '2 | 310.00 | 25.00 | 30.00 | 315.00 | 15.00',
    ],
    [
      '3 × Pistachio at 135, one of them with a greeting card at 8',
      { ...DELIVERED, lines: [box(2, 135), box(1, 135, 8)] },
      '3 | 413.00 | 0.00 | 30.00 | 443.00 | 21.10',
    ],
    [
      '1 × Pistachio at 135 with a code of 150 off',
      { ...DELIVERED, lines: [box(1, 135)], code: off(150) },
      '1 | 135.00 | 135.00 | 30.00 | 30.00 | 1.43',
    ],
    [
      'The same, picked up at the branch',
      { ...PICKED_UP, lines: [box(1, 135)], code: off(150) },
      '1 | 135.00 | 135.00 | 0.00 | 0.00 | 0.00',
    ],
    [
      '2 × Evening Box at 165, each with a ribbon',
      { ...DELIVERED, lines: [box(2, 165, 10)] },
      '2 | 350.00 | 0.00 | 30.00 | 380.00 | 18.10',
    ],
    [
      '5 × Saffron Box at 175, 15% off, at most 60',
      { ...DELIVERED, lines: [box(5, 175)], code: percent(15, 60) },
      '5 | 875.00 | 60.00 | 0.00 | 815.00 | 38.81',
    ],
  ])('%s', (_, input, expected) => expect(row(input)).toBe(expected));
});

describe('at the edges', () => {
  test('an empty cart costs nothing, not even the delivery, with or without a code', () => {
    for (const code of [undefined, off(25), percent(10)]) {
      expect(row({ ...DELIVERED, lines: [], code })).toBe('0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00');
    }
  });

  test('100% off leaves the delivery', () => {
    const totals = calculateTotals({ ...DELIVERED, lines: [box(1, 165, 18)], code: percent(100) });
    expect(totals).toMatchObject({ discountFils: 18_300, totalFils: 3000 });
  });

  test('exactly in the middle it is rounded up: 22.875 becomes 23.00', () => {
    expect(calculateTotals({ ...DELIVERED, lines: [box(1, 228.75)], code: percent(10) }).discountFils).toBe(2300);
  });

  test('without a tax number there is no VAT', () => {
    expect(calculateTotals({ ...DELIVERED, vatRateBps: 0, lines: [box(1, 165)] })).toMatchObject({
      totalFils: 19_500,
      vatFils: 0,
    });
  });

  test('a percentage that stays below its maximum: 15% of 165, at most 60', () => {
    expect(calculateTotals({ ...DELIVERED, lines: [box(1, 165)], code: percent(15, 60) }).discountFils).toBe(2475);
  });

  test('the fee, and how many items are missing until it falls away, both from the settings', () => {
    const delivery = (quantity: number, more = {}) => {
      const totals = calculateTotals({ ...DELIVERED, ...more, lines: [box(quantity, 135)] });
      return [totals.deliveryFeeFils, totals.itemsUntilFree];
    };
    expect([1, 3, 4, 5].map((quantity) => delivery(quantity))).toEqual([
      [3000, 3],
      [3000, 1],
      [0, 0],
      [0, 0],
    ]);
    expect(delivery(5, { deliveryFeeFils: 4500, freeDeliveryFromItems: 6 })).toEqual([4500, 1]);
    expect(delivery(1, { freeDeliveryFromItems: 1 })).toEqual([0, 0]);
    expect(delivery(1, { deliveryFeeFils: 0 })).toEqual([0, 0]); // also a pickup
  });
});

test('2,000 carts at random keep the rules', () => {
  let seed = 20_261_229;
  /** A whole number from 0 to below n, the same ones in every run. */
  const random = (n: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % n;
  };
  for (let n = 0; n < 2000; n++) {
    const lines = Array.from({ length: random(6) }, () => ({
      quantity: 1 + random(50),
      unitFils: 25 * random(4000),
      extrasFils: 25 * random(100),
    }));
    const code = [
      undefined,
      { type: 'FIXED' as const, value: 25 * random(8000), maxDiscountFils: null },
      { type: 'PERCENT' as const, value: 1 + random(100), maxDiscountFils: random(2) ? 25 * random(2000) : null },
    ][random(3)];
    const input = {
      lines,
      code,
      deliveryFeeFils: 25 * random(200),
      freeDeliveryFromItems: 1 + random(8),
      vatRateBps: 500,
    };
    const { vatFils, itemCount, itemsUntilFree, ...money } = calculateTotals(input);
    const { subtotalFils, discountFils, deliveryFeeFils, totalFils } = money;
    const cart = JSON.stringify(input);
    expect(totalFils, cart).toBe(subtotalFils - discountFils + deliveryFeeFils);
    expect(discountFils, cart).toBeGreaterThanOrEqual(0);
    expect(discountFils, cart).toBeLessThanOrEqual(subtotalFils);
    for (const fils of Object.values(money)) expect(fils % 25, cart).toBe(0);
    expect(itemsUntilFree === 0, cart).toBe(deliveryFeeFils === 0);
    expect(vatFils, cart).toBeLessThanOrEqual(Math.ceil(totalFils / 21));

    const [first, ...others] = lines;
    if (!first) continue;
    const more = calculateTotals({ ...input, lines: [{ ...first, quantity: first.quantity + 1 }, ...others] });
    expect(more.subtotalFils - more.discountFils, cart).toBeGreaterThanOrEqual(subtotalFils - discountFils);
    expect(more.itemCount).toBe(itemCount + 1);
  }
});
