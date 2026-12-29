import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cancelOrder } from '@/server/actions/order';
import { finishPaying } from '@/server/actions/payment';
import { db } from '@/server/db';
import { provider } from '@/server/payments/provider';
import { getOrderByToken, getPhotosOf } from '@/server/queries/orders';
import { newsOf } from '@/server/rules/news';
import { startPayment } from '@/server/services/payments';
import { closeShop, givenItem, givenOrder, givenShop, line, readOrder } from './shop';

// What the page of an order reads, and what it can do

let box: { id: string };
beforeEach(async () => {
  await givenShop();
  await db.rateLimitBucket.deleteMany();
  await db.productImage.deleteMany();
  box = await givenItem(100, { stock: 3 });
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await closeShop();
  await db.productImage.deleteMany();
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

const soon = () => new Date(Date.now() + 60_000);
const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: box.id } })).stock;
/** The actions take the time of this moment, so the order has to wait from now on. */
async function waiting(paymentExpiresAt = soon()) {
  const order = await givenOrder([line(box)], { payment: 'CARD' });
  await db.order.update({ where: { id: order.id }, data: { paymentExpiresAt } });
  return order;
}

test('cancelled once: the box is back once, and a second press says so', async () => {
  const { id, token } = await givenOrder([line(box)]);
  expect(await stock()).toBe(2);
  expect(await cancelOrder({ token })).toEqual({ ok: true, data: undefined });
  expect(await cancelOrder({ token })).toEqual({ ok: false, error: { code: 'NOT_FOUND' } });
  expect(await stock()).toBe(3);
  expect(await readOrder(id)).toMatchObject({ status: 'CANCELLED' });
});

test('too late: the team has begun, and nothing changes', async () => {
  const { id, token } = await givenOrder([line(box)]);
  await db.order.update({ where: { id }, data: { status: 'PREPARING' } });
  expect(await cancelOrder({ token })).toEqual({ ok: false, error: { code: 'TOO_LATE' } });
  expect(await readOrder(id)).toMatchObject({ status: 'PREPARING' });
  expect(await stock()).toBe(2);
});

test('cancelled while it waits for its payment: the gateway closes its page first', async () => {
  const close = vi.spyOn(provider, 'close');
  const { id, token } = await waiting();
  await startPayment(db, token, new Date());
  const { providerRef } = await db.payment.findFirstOrThrow({ where: { orderId: id } });
  expect(await cancelOrder({ token })).toMatchObject({ ok: true });
  expect(close.mock.calls).toEqual([[providerRef]]);
  expect(await stock()).toBe(3);
});

test('paid in the very moment it is cancelled: the page says that the money comes back', async () => {
  vi.spyOn(provider, 'close').mockResolvedValue('PAID');
  const { token } = await waiting();
  await startPayment(db, token, new Date());
  expect(await cancelOrder({ token })).toMatchObject({ ok: true });
  // Both in the same millisecond, and the database may have the second one first
  const paid = await db.orderEvent.findFirstOrThrow({ where: { order: { token }, type: 'STATUS', toStatus: 'NEW' } });
  await db.orderEvent.delete({ where: { id: paid.id } });
  await db.orderEvent.create({ data: paid });
  const order = await getOrderByToken(token, new Date());
  expect(order).toMatchObject({ status: 'CANCELLED', payments: [{ status: 'PAID' }] });
  expect(order && newsOf(order, new Date())).toBe('cancelledPaid');
  expect(await stock()).toBe(3);
});

test('its time has passed and the gateway is silent: nobody reads that the boxes are still held', async () => {
  vi.spyOn(provider, 'close').mockRejectedValue(new Error('silent'));
  const { id, token } = await waiting();
  await startPayment(db, token, new Date());
  const later = new Date(Date.now() + 61_000);
  const order = await getOrderByToken(token, later);
  expect(order).toMatchObject({ id, status: 'AWAITING_PAYMENT' });
  expect(order && newsOf(order, later)).toBe('over');
});

test('"Finish paying" opens a page as long as it waits, and never for one that is over', async () => {
  const order = await waiting();
  expect(await finishPaying({ token: order.token })).toEqual({
    ok: true,
    data: expect.stringContaining(`/checkout/pay/${order.token}`),
  });
  const late = await waiting(new Date(Date.now() - 1));
  expect(await finishPaying({ token: late.token })).toEqual({ ok: false, error: { code: 'NOT_FOUND' } });
  expect(await readOrder(late.id)).toMatchObject({ status: 'CANCELLED' });
});

test('a chocolate that was removed since is still there, with its photo', async () => {
  const photo = { key: 'products/old', width: 10, height: 10, blurDataUrl: '', isCutout: true };
  await db.productImage.create({ data: { ...photo, position: 0, productId: box.id } });
  const { token } = await givenOrder([line(box, 2)]);
  await db.productImage.updateMany({ data: { productId: null } });
  await db.product.delete({ where: { id: box.id } });
  const order = await getOrderByToken(token, new Date());
  if (!order) throw new Error('no order');
  expect(order.items).toMatchObject([{ product: null, imageKey: photo.key, quantity: 2, lineTotalFils: 20_000 }]);
  expect(await getPhotosOf(order)).toEqual({ [photo.key]: photo });
});

test('an address that nobody was given finds nothing', async () => {
  for (const token of ['nobody', '', 'x\u0000', `${'a'.repeat(101)}`]) {
    expect(await getOrderByToken(token, new Date())).toBeNull();
  }
});
