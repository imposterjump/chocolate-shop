import { expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import { wordFor } from '@/lib/status';
import { newsOf, paymentStep } from '@/server/rules/news';

const NOW = new Date('2026-12-28T10:00:00Z');
const minutes = (n: number) => new Date(+NOW + n * 60_000);
type Order = Parameters<typeof newsOf>[0];
const by = (who: Order['events'][number]['by'], ago: number) => ({
  type: 'STATUS' as const,
  by: who,
  createdAt: minutes(-ago),
});
const order = (status: OrderStatus, more: Partial<Order> = {}): Order => ({
  status,
  branchId: null,
  dueUntil: minutes(26 * 60),
  timeChangedAt: null,
  paymentExpiresAt: null,
  events: [by('CUSTOMER', 60)],
  payments: [],
  ...more,
});
const news = (status: OrderStatus, more?: Partial<Order>) => newsOf(order(status, more), NOW);

test('thanks for ten minutes, and only to whoever has just ordered', () => {
  expect(news('NEW', { events: [by('CUSTOMER', 9)] })).toBe('thanks');
  expect(news('NEW', { events: [by('CUSTOMER', 40), by('SYSTEM', 1)] })).toBe('thanks'); // paid a minute ago
  expect(news('NEW', { events: [by('CUSTOMER', 11)] })).toBe('arrives');
  expect(news('NEW', { events: [by('CUSTOMER', 9), by('TEAM', 1)] })).toBe('arrives'); // taken back by the team
  expect(news('PREPARING', { events: [by('CUSTOMER', 1)] })).toBe('arrives');
});

test('a time that is over is never shown as if it were still coming', () => {
  const dueUntil = minutes(0);
  for (const status of ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY'] as const) {
    expect(news(status, { dueUntil, timeChangedAt: minutes(-90) })).toBe('late');
  }
  expect(news('PREPARING', { dueUntil, branchId: 'quoz' })).toBe('late');
  expect(news('OUT_FOR_DELIVERY', { dueUntil, branchId: 'quoz' })).toBeNull(); // it waits in the branch
  expect(news('DELIVERED', { dueUntil })).toBe('delivered');
  expect(news('OUT_FOR_DELIVERY', { dueUntil: minutes(1) })).toBe('arrives'); // the end counts, not the beginning
});

test('a new time is said until it arrives', () => {
  expect(news('PREPARING', { timeChangedAt: minutes(-90) })).toBe('timeChanged');
  expect(news('DELIVERED', { timeChangedAt: minutes(-90) })).toBe('delivered');
});

test('waiting for its payment, and still waiting after its time because the gateway is silent', () => {
  const events = [by('CUSTOMER', 1)];
  expect(news('AWAITING_PAYMENT', { events, paymentExpiresAt: minutes(1) })).toBe('finishUntil');
  expect(news('AWAITING_PAYMENT', { events, paymentExpiresAt: minutes(0) })).toBe('over');
});

test('cancelled: by whom, and what becomes of the money', () => {
  const [byShop, byTime] = [[by('TEAM', 1)], [by('CUSTOMER', 40), by('SYSTEM', 1)]];
  const paid = [{ status: 'FAILED' as const }, { status: 'PAID' as const }];
  const back = [{ status: 'REFUNDED' as const }];
  expect(news('CANCELLED', { events: byShop })).toBe('nothingToPay');
  expect(news('CANCELLED', { events: byTime })).toBe('over');
  expect(news('CANCELLED', { events: byShop, payments: paid })).toBe('cancelledPaid');
  expect(news('CANCELLED', { events: byTime, payments: paid })).toBe('paidTooLate');
  expect(news('CANCELLED', { events: byShop, payments: back })).toBe('refunded');
});

test('a pickup has other words for two steps', () => {
  expect(wordFor('OUT_FOR_DELIVERY', true)).toBe('READY');
  expect(wordFor('DELIVERED', true)).toBe('PICKED_UP');
  expect(wordFor('PREPARING', true)).toBe('PREPARING');
  expect(wordFor('OUT_FOR_DELIVERY', false)).toBe('OUT_FOR_DELIVERY');
});

test('money that came too late and was given back is no payment that never came', () => {
  const over = { events: [by('CUSTOMER', 60), by('SYSTEM', 1)] };
  expect(paymentStep(order('CANCELLED', over))).toBe('OVER');
  for (const status of ['PAID', 'REFUNDED'] as const) {
    expect(paymentStep(order('CANCELLED', { ...over, payments: [{ status }] }))).toBe('DONE');
  }
});
