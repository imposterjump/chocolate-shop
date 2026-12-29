import { expect, test } from 'vitest';
import { OrderStatus } from '@/generated/prisma/enums';
import { isTrue, type Message, messageOf, toSendAgain } from '@/server/rules/messages';

const all = Object.values(OrderStatus);
const said = (from: OrderStatus, { isPickup = false, hasNewTime = false } = {}) =>
  all.map((to) => (to === from ? '-' : messageOf({ from, to, isPickup, hasNewTime })));

test('what the customer hears when an order moves', () => {
  // waits for its payment, new, prepared, on the way, delivered, cancelled
  expect(said('NEW')).toEqual([null, '-', null, 'way', 'delivered', 'cancelled']);
  expect(said('NEW', { isPickup: true })).toEqual([null, '-', null, 'ready', 'pickedUp', 'cancelled']);
  expect(said('OUT_FOR_DELIVERY', { hasNewTime: true })).toEqual([
    'time',
    'time',
    'time',
    '-',
    'delivered',
    'cancelled',
  ]);
  // It was cancelled, or never paid: only now it is an order, with whatever time
  expect(said('CANCELLED')).toEqual(['received', 'received', 'received', 'way', 'delivered', '-']);
  expect(said('AWAITING_PAYMENT', { hasNewTime: true })).toEqual([
    '-',
    'received',
    'received',
    'way',
    'delivered',
    'cancelled',
  ]);
});

test('nothing is said that is not true any more', () => {
  const when = (message: Message, branchId: string | null = null) =>
    all.filter((status) => isTrue(message, { status, branchId }));
  for (const message of ['received', 'time', 'team'] as const)
    expect(when(message)).toEqual(['NEW', 'PREPARING', 'OUT_FOR_DELIVERY']);
  expect(when('way')).toEqual(['OUT_FOR_DELIVERY']);
  expect(when('way', 'quoz')).toEqual([]); // nothing is on its way to somebody who comes for it
  expect(when('ready', 'quoz')).toEqual(['OUT_FOR_DELIVERY']);
  expect(when('delivered')).toEqual(['DELIVERED']);
  expect(when('cancelled')).toEqual(['CANCELLED']);
});

const mail = (message: string, failed = false) => ({ type: 'NOTIFICATION', message, failed });
const again = (status: OrderStatus, ...events: { type: string; message: string | null; failed: boolean }[]) =>
  toSendAgain({ status, branchId: null, events }).map(({ message, failed }) => (failed ? `${message}!` : message));

test('sent again: what has failed and was not sent since, and "We have your order" always', () => {
  expect(again('NEW')).toEqual(['received']);
  expect(again('NEW', mail('received'), mail('team'))).toEqual(['received']);
  expect(again('NEW', mail('received', true), mail('team'))).toEqual(['received!']); // not hidden by the other one
  expect(again('NEW', mail('received', true), mail('received'))).toEqual(['received']);
  expect(again('NEW', mail('received'), mail('received', true))).toEqual(['received!']);
  expect(again('NEW', mail('team', true))).toEqual(['received', 'team!']);
  expect(again('OUT_FOR_DELIVERY', mail('way', true), mail('time', true))).toEqual(['received', 'way!', 'time!']);
  expect(again('DELIVERED', mail('way', true), mail('delivered', true))).toEqual(['delivered!']);
  expect(again('CANCELLED', mail('received', true))).toEqual([]);
  expect(again('NEW', { type: 'NOTE', message: 'way', failed: true })).toEqual(['received']);
});
