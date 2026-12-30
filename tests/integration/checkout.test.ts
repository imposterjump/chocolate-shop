import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { IN_TEN_MINUTES } from '@/lib/limits';
import type { PlaceOrderInput } from '@/lib/types';
import { sendOrder } from '@/server/actions/checkout';
import { db } from '@/server/db';
import { log } from '@/server/log';
import { provider } from '@/server/payments/provider';
import { closeShop, givenCode, givenItem, givenShop, line, orderInput, SARA } from './shop';

// What "Place order" does around the service: limits, cookies and the way to the payment page

const visitor = vi.hoisted(() => ({ address: '', cookies: new Map<string, string>() }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': visitor.address }),
  cookies: async () => ({
    get: () => undefined,
    set: (name: string, value: string) => visitor.cookies.set(name, value),
  }),
}));
const shop = vi.hoisted(() => ({ takesCards: true }));
vi.mock('@/server/payments/provider', async (original) => ({
  ...(await original<object>()),
  get takesCards() {
    return shop.takesCards;
  },
}));

let box: { id: string };
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-28T10:00:00Z'), toFake: ['Date'] });
  await givenShop();
  await db.rateLimitBucket.deleteMany();
  box = await givenItem(100, { stock: 500 });
  visitor.address = '198.51.100.7';
  visitor.cookies.clear();
  shop.takesCards = true;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
afterAll(async () => {
  await closeShop();
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

const wish = async (more: Partial<PlaceOrderInput> = {}) => {
  const { to, contact, ...order } = await orderInput([line(box)], more);
  return { ...order, details: { to, contact } } as Parameters<typeof sendOrder>[0];
};
const send = async (more: Partial<PlaceOrderInput> = {}) => sendOrder(await wish(more));
const codeOf = (answer: Awaited<ReturnType<typeof sendOrder>>) => (answer.ok ? 'placed' : answer.error.code);
/** The tests run with a hundred times the limits, see services/limits.ts. */
const used = async (count: number) => db.rateLimitBucket.updateMany({ data: { count: count * 100 } });
/** For whom something is counted: "order" is one for the phone and one for the email. */
const counts = async (what: string) =>
  (await db.rateLimitBucket.findMany({ where: { key: { startsWith: `${what} ` } } })).map(({ count }) => count);

test('in cash: to the order, and this device remembers it', async () => {
  const answer = await send();
  if (!answer.ok) throw new Error(answer.error.code);
  const { token, next, isOld } = answer.data;
  expect([next, isOld]).toEqual([`/en/orders/${token}`, false]);
  expect(Object.fromEntries(visitor.cookies)).toEqual({ orders: token });
});

test('the same key with something else: the first order, and that it is an old one', async () => {
  const first = await wish();
  const one = await sendOrder(first);
  const other = await wish({ key: first.key, lines: [line(box, 3)] });
  const two = await sendOrder(other);
  if (!one.ok || !two.ok) throw new Error('refused');
  expect(two.data).toEqual({ ...one.data, isOld: true });
  expect(await db.order.count()).toBe(1);
});

test('by card: to the payment page. A silent gateway: to the order, which is there', async () => {
  const answer = await send({ payment: 'CARD' });
  expect(answer).toMatchObject({ ok: true, data: { next: expect.stringContaining('/en/checkout/pay/') } });

  vi.spyOn(provider, 'start').mockRejectedValue(new Error('silent'));
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  const silent = await wish({ payment: 'CARD' });
  const late = await sendOrder(silent);
  expect(late).toMatchObject({ ok: true, data: { next: expect.stringContaining('/en/orders/') } });
  expect(error.mock.calls[0]?.[0]).toMatchObject({ orderId: expect.any(String) });
  vi.mocked(provider.start).mockRestore();
  expect(await sendOrder(silent)).toMatchObject({ data: { next: expect.stringContaining('/en/checkout/pay/') } });
  expect(await db.order.count()).toBe(2);
});

test('no card while nobody could pay with a real one', async () => {
  shop.takesCards = false;
  expect(await send({ payment: 'CARD' })).toEqual({ ok: false, error: { code: 'VALIDATION', field: 'payment' } });
  expect(codeOf(await send())).toBe('placed');
});

test('too many tries from one place lock out nobody else', async () => {
  expect(codeOf(await send())).toBe('placed');
  await used(IN_TEN_MINUTES.orderAddress);
  await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: 'order ' } } });
  for (let n = 0; n < IN_TEN_MINUTES.order + 2; n++) expect(codeOf(await send())).toBe('RATE_LIMITED');
  expect(await counts('order')).toEqual([0, 0]);
  visitor.address = '198.51.100.8';
  expect(codeOf(await send())).toBe('placed');
});

test('only orders count for a phone and an email, and only unknown codes for a code', async () => {
  await givenCode('WELCOME10');
  expect(codeOf(await send({ totalSeenFils: 1 }))).toBe('PRICE_CHANGED');
  expect([await counts('order'), await counts('orderAddress')]).toEqual([[0, 0], [1]]); // the address counts every try
  expect(codeOf(await send({ code: 'WELCOME10' }))).toBe('placed');
  expect([await counts('order'), await counts('codeAddress')]).toEqual([[1, 1], [0]]);
  const other = { ...SARA, email: 'lina@example.com', phone: '+971507654321' };
  expect(codeOf(await send({ code: 'NOTHING', contact: other }))).toBe('CODE_UNKNOWN');
  expect(await counts('codeAddress')).toEqual([1]);
});
