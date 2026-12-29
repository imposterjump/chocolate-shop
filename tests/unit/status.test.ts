import { describe, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import type { OrderFacts, StatusEffects } from '@/lib/types';
import { effectsOf, nextStatus } from '@/server/rules/status';

const ALL: OrderStatus[] = ['AWAITING_PAYMENT', 'NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

test('the next step of an order', () => {
  expect(ALL.map(nextStatus)).toEqual([null, 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', null, null]);
});

type Payment = Pick<OrderFacts, 'paymentMethod' | 'paymentStatus'>;
const PAYMENTS: Payment[] = [
  { paymentMethod: 'CASH', paymentStatus: 'UNPAID' },
  { paymentMethod: 'CASH', paymentStatus: 'PAID' },
  { paymentMethod: 'CARD', paymentStatus: 'PAID' },
  { paymentMethod: 'CARD', paymentStatus: 'UNPAID' },
  { paymentMethod: 'CARD', paymentStatus: 'REFUNDED' },
];
const NOTHING: StatusEffects = {
  stock: null,
  payment: null,
  becomesCash: false,
  needsNewTime: false,
  tellByDefault: false,
};

/** The table of P2A-03, row by row. */
function expected(from: OrderStatus, to: OrderStatus, { paymentMethod, paymentStatus }: Payment, isLate: boolean) {
  const cash = (payment: 'PAID' | 'UNPAID') => (paymentMethod === 'CASH' ? payment : null);
  switch (`${from} > ${to}`) {
    case 'NEW > PREPARING':
    case 'PREPARING > NEW':
      return NOTHING;
    case 'NEW > OUT_FOR_DELIVERY':
    case 'PREPARING > OUT_FOR_DELIVERY':
      return { ...NOTHING, tellByDefault: true };
    case 'NEW > DELIVERED':
    case 'PREPARING > DELIVERED':
    case 'OUT_FOR_DELIVERY > DELIVERED':
      return { ...NOTHING, payment: cash('PAID'), tellByDefault: true };
    case 'AWAITING_PAYMENT > CANCELLED':
    case 'NEW > CANCELLED':
    case 'PREPARING > CANCELLED':
    case 'OUT_FOR_DELIVERY > CANCELLED':
      return { ...NOTHING, stock: 'GIVE_BACK', tellByDefault: true };
    case 'DELIVERED > CANCELLED':
      return { ...NOTHING, stock: 'GIVE_BACK', payment: cash('UNPAID'), tellByDefault: true };
    case 'DELIVERED > NEW':
    case 'DELIVERED > PREPARING':
    case 'DELIVERED > OUT_FOR_DELIVERY':
      return { ...NOTHING, payment: cash('UNPAID'), needsNewTime: true };
    case 'OUT_FOR_DELIVERY > NEW':
    case 'OUT_FOR_DELIVERY > PREPARING':
      return { ...NOTHING, needsNewTime: true };
  }
  if (from !== 'CANCELLED' && from !== 'AWAITING_PAYMENT') throw new Error(`no row for ${from} > ${to}`);
  const becomesCash = paymentMethod === 'CARD' && paymentStatus !== 'PAID';
  const isCash = paymentMethod === 'CASH' || becomesCash;
  return {
    stock: from === 'CANCELLED' ? 'TAKE' : null,
    payment: isCash ? (to === 'DELIVERED' ? 'PAID' : 'UNPAID') : null,
    becomesCash,
    needsNewTime: isLate && to !== 'DELIVERED',
    tellByDefault: false,
  };
}

describe('what a change of status brings with it (BR-15)', () => {
  for (const from of ALL) {
    for (const to of ALL) {
      test(`${from} to ${to}`, () => {
        for (const payment of PAYMENTS) {
          for (const isLate of [false, true]) {
            const change = () => effectsOf({ status: from, ...payment, isLate }, to);
            if (from === to || to === 'AWAITING_PAYMENT') expect(change).toThrow();
            else expect(change()).toEqual(expected(from, to, payment, isLate));
          }
        }
      });
    }
  }

  test('a card order that was never paid becomes a cash order when the team takes it on (BR-29)', () => {
    const order = {
      status: 'AWAITING_PAYMENT',
      paymentMethod: 'CARD',
      paymentStatus: 'UNPAID',
      isLate: false,
    } as const;
    expect(effectsOf(order, 'PREPARING')).toEqual({ ...NOTHING, becomesCash: true, payment: 'UNPAID' });
    expect(effectsOf(order, 'DELIVERED')).toEqual({ ...NOTHING, becomesCash: true, payment: 'PAID' });
  });
});
