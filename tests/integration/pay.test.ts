import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { finishDemoPayment, getPaymentStep, payInCash } from '@/server/actions/payment';
import { db } from '@/server/db';
import { startPayment } from '@/server/services/payments';
import { cancelByCustomer } from '@/server/services/status';
import { closeShop, givenItem, givenOrder, givenShop, line, readOrder } from './shop';

// What the card page of the demonstration may do, and when

const shop = vi.hoisted(() => ({ isDemo: true }));
vi.mock('@/server/payments/provider', async (original) => ({
  ...(await original<object>()),
  get isDemo() {
    return shop.isDemo;
  },
}));

let box: { id: string };
beforeEach(async () => {
  shop.isDemo = true;
  await givenShop();
  box = await givenItem(100, { stock: 3 });
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

/** A card order with an open payment page. The actions take the time of this moment, so it has to wait from now on. */
async function waiting(minutes = 30) {
  const order = await givenOrder([line(box)], { payment: 'CARD' });
  const paymentExpiresAt = new Date(Date.now() + minutes * 60_000);
  await db.order.update({ where: { id: order.id }, data: { paymentExpiresAt: new Date(Date.now() + 60_000) } });
  await startPayment(db, order.token, new Date());
  await db.order.update({ where: { id: order.id }, data: { paymentExpiresAt } });
  return order;
}
const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: box.id } })).stock;

test('declined, then paid, and paid only once', async () => {
  const order = await waiting();
  const { token } = order;
  expect(await getPaymentStep({ token })).toEqual({ ok: true, data: 'WAITING' });
  expect(await finishDemoPayment({ token, result: 'FAILED' })).toEqual({ ok: true, data: 'DECLINED' });
  expect(await finishDemoPayment({ token, result: 'PAID' })).toEqual({ ok: true, data: 'DONE' });
  expect(await finishDemoPayment({ token, result: 'PAID' })).toEqual({ ok: true, data: 'DONE' });
  expect(await readOrder(order.id)).toMatchObject({ status: 'NEW', paymentStatus: 'PAID' });
  expect(await db.payment.count({ where: { status: 'PAID' } })).toBe(1);
});

test('in the real shop nobody pays with the demonstration', async () => {
  const order = await waiting();
  shop.isDemo = false;
  const answer = await finishDemoPayment({ token: order.token, result: 'PAID' });
  expect(answer).toEqual({ ok: false, error: { code: 'NOT_ALLOWED' } });
  expect(await readOrder(order.id)).toMatchObject({ status: 'AWAITING_PAYMENT', paymentStatus: 'UNPAID' });
});

test('too late: the boxes go back first, and nothing is paid', async () => {
  const order = await waiting(-1);
  expect(await stock()).toBe(2);
  expect(await finishDemoPayment({ token: order.token, result: 'PAID' })).toEqual({ ok: true, data: 'OVER' });
  expect(await stock()).toBe(3);
  expect(await db.payment.count({ where: { status: 'PAID' } })).toBe(0);
  expect(await payInCash({ token: order.token })).toEqual({ ok: false, error: { code: 'NOT_FOUND' } });
});

test('paid too late and sold out since: the order page tells it, not "back on the shelf"', async () => {
  const order = await waiting(-1);
  expect(await getPaymentStep({ token: order.token })).toEqual({ ok: true, data: 'OVER' });
  await db.payment.updateMany({ data: { status: 'PAID' } });
  expect(await getPaymentStep({ token: order.token })).toEqual({ ok: true, data: 'DONE' });
});

test('cancelled by the customer is not "over", and an unknown link says nothing', async () => {
  const { token } = await waiting();
  await cancelByCustomer(db, token, new Date());
  expect(await getPaymentStep({ token })).toEqual({ ok: true, data: 'DONE' });
  for (const unknown of ['nobody', 'x\u0000', '../x', ''])
    expect(await getPaymentStep({ token: unknown })).toMatchObject({ ok: false });
});
