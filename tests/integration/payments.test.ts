import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { POST } from '@/app/api/payments/webhook/route';
import { db } from '@/server/db';
import { provider } from '@/server/payments/provider';
import { listRefunds } from '@/server/queries/payments';
import {
  changeOrder,
  closePayments,
  expireUnpaidOrders,
  giveBackPayment,
  recordPayment,
  startPayment,
  switchToCash,
} from '@/server/services/payments';
import { cancelByCustomer, changeStatus } from '@/server/services/status';
import { invite, removePeople } from './people';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, readOrder, SARA } from './shop';
import { isStandIn } from './stand-in';

const OVER = new Date(NOW.getTime() + 30 * 60_000); // the moment in which the 30 minutes are over
let box: { id: string };
beforeEach(async () => {
  await givenShop();
  box = await givenItem(100, { stock: 3 });
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

const card = (contact = SARA) => givenOrder([line(box)], { payment: 'CARD', contact });
type Order = { id: string; token: string };
/** A payment page is opened. Answers with the name of this attempt. */
async function open(order: Order) {
  const answer = await startPayment(db, order.token, NOW);
  if (!answer.ok) throw new Error('refused');
  const last = await db.payment.findFirstOrThrow({ where: { orderId: order.id }, orderBy: [{ createdAt: 'desc' }] });
  return last.providerRef;
}
const report = async (ref: string, result: 'PAID' | 'FAILED' = 'PAID', amountFils = 13000, now = NOW) =>
  (await recordPayment(db, { provider: 'demo', ref, amountFils, result, now }))?.outcome;
const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: box.id } })).stock;
const refunds = async () => (await listRefunds()).map(({ amountFils }) => amountFils);
const shows = async (order: Order, state: Record<string, unknown>) =>
  expect(await readOrder(order.id)).toMatchObject(state);

const PAID = { status: 'NEW', paymentMethod: 'CARD', paymentStatus: 'PAID', paymentExpiresAt: null, cancelledAt: null };

test('an order is paid: it is new, and both are written down', async () => {
  const order = await card();
  expect(await startPayment(db, order.token, NOW)).toEqual({
    ok: true,
    data: { redirectUrl: `/en/checkout/pay/${order.token}` },
  });
  expect(await report(await open(order))).toBe('DONE');
  await shows(order, PAID);
  const { events } = await readOrder(order.id);
  expect(events.slice(1)).toMatchObject([
    { type: 'PAYMENT', by: 'SYSTEM', failed: false },
    { type: 'STATUS', by: 'SYSTEM', fromStatus: 'AWAITING_PAYMENT', toStatus: 'NEW' },
  ]);
  expect(await refunds()).toEqual([]);
});

test('T12: reported twice it counts once, and a payment that nobody knows changes nothing', async () => {
  const order = await card();
  const ref = await open(order);
  expect([await report(ref), await report(ref), await report(ref, 'FAILED')]).toEqual(['DONE', 'KNOWN', 'KNOWN']);
  await shows(order, PAID);
  expect((await readOrder(order.id)).events).toHaveLength(3);
  expect(await report('nobody-knows')).toBeUndefined();
});

test('a card is declined: the order waits on, and another card on the same page may pay', async () => {
  const order = await card();
  const ref = await open(order);
  expect(await report(ref, 'FAILED', 0)).toBe('DONE');
  await shows(order, { status: 'AWAITING_PAYMENT', paymentStatus: 'UNPAID' });
  expect((await readOrder(order.id)).events.at(-1)).toMatchObject({ type: 'PAYMENT', failed: true });
  expect(await report(ref)).toBe('DONE');
  await shows(order, PAID);
});

test('another amount than the total pays nothing. What arrived is kept, to be given back', async () => {
  const order = await card();
  expect(await report(await open(order), 'PAID', 1300)).toBe('REFUND_NEEDED');
  await shows(order, { status: 'AWAITING_PAYMENT', paymentStatus: 'UNPAID' });
  expect(await refunds()).toEqual([1300]);
});

test('paid after the time was over: it comes back, if its boxes are still there', async () => {
  const order = await card();
  const ref = await open(order);
  await expireUnpaidOrders(db, OVER);
  await shows(order, { status: 'CANCELLED', cancelledAt: OVER });
  expect(await stock()).toBe(3);
  expect(await report(ref)).toBe('DONE');
  await shows(order, PAID);
  expect([await stock(), await refunds()]).toEqual([2, []]);
});

test('paid too late and sold out since: the money is kept for giving back, the order stays cancelled', async () => {
  const order = await givenOrder([line(box, 2)], { payment: 'CARD' });
  const ref = await open(order);
  await expireUnpaidOrders(db, OVER);
  await givenOrder([line(box, 2)]);
  expect(await report(ref, 'PAID', 23000)).toBe('REFUND_NEEDED');
  await shows(order, { status: 'CANCELLED', paymentStatus: 'UNPAID' });
  expect([await stock(), await refunds()]).toEqual([1, [23000]]);
  expect(await db.payment.findFirst()).toMatchObject({ status: 'PAID', amountFils: 23000 });
});

test('cancelled by a person, also with "Change order": money that arrives does not bring it back', async () => {
  const [changed, cancelled] = [await card(), await card()];
  const refs = [await open(changed), await open(cancelled)];
  expect(await changeOrder(db, changed.token, NOW)).toBe('FREE');
  await cancelByCustomer(db, cancelled.token, NOW);
  for (const ref of refs) expect(await report(ref)).toBe('REFUND_NEEDED');
  await shows(changed, { status: 'CANCELLED' });
  await shows(cancelled, { status: 'CANCELLED' });
  expect([await stock(), await refunds()]).toEqual([3, [13000, 13000]]);
});

test('the time ran out, the team took it back, then a person cancelled it: the money does not bring it back', async () => {
  const order = await card();
  const ref = await open(order);
  await expireUnpaidOrders(db, OVER);
  const [later, atLast] = [1, 2].map((minutes) => new Date(OVER.getTime() + minutes * 60_000)) as [Date, Date];
  const by = { type: 'SYSTEM' } as const;
  await changeStatus(db, { orderId: order.id, expected: 'CANCELLED', to: 'NEW', by, now: later });
  await cancelByCustomer(db, order.token, atLast);
  expect(await report(ref)).toBe('REFUND_NEEDED');
  await shows(order, { status: 'CANCELLED' });
  expect([await stock(), await refunds()]).toEqual([3, [13000]]);
});

test('money that was given back is reported once more: it does not count again', async () => {
  const order = await card();
  const ref = await open(order);
  await report(ref);
  await cancelByCustomer(db, order.token, NOW);
  expect(await refunds()).toEqual([13000]);
  await db.payment.updateMany({ data: { status: 'REFUNDED' } });
  expect(await report(ref)).toBe('KNOWN');
  expect(await refunds()).toEqual([]);
});

test('the gateway does not answer: the order waits, and the next try works', async () => {
  const order = await card();
  vi.spyOn(provider, 'start').mockRejectedValueOnce(new Error('the gateway does not answer'));
  await expect(startPayment(db, order.token, NOW)).rejects.toThrow('the gateway does not answer');
  await shows(order, { status: 'AWAITING_PAYMENT', paymentStatus: 'UNPAID' });
  expect(await db.payment.count()).toBe(0);
  expect(await report(await open(order))).toBe('DONE');
});

test('changed to cash, then the card is paid after all: nothing to collect at the door', async () => {
  const order = await card();
  const ref = await open(order);
  expect(await switchToCash(db, order.token, NOW)).toEqual({ ok: true, data: { orderId: order.id } });
  await shows(order, { status: 'NEW', paymentMethod: 'CASH', paymentStatus: 'UNPAID', paymentExpiresAt: null });
  expect(await report(ref)).toBe('DONE');
  await shows(order, PAID);
  expect(await refunds()).toEqual([]);
});

test('changed to cash and paid at the door, then the card as well: one of the two is given back', async () => {
  const order = await card();
  const ref = await open(order);
  await switchToCash(db, order.token, NOW);
  const by = { type: 'SYSTEM' } as const;
  await changeStatus(db, { orderId: order.id, expected: 'NEW', to: 'DELIVERED', by, now: NOW });
  expect(await report(ref)).toBe('REFUND_NEEDED');
  await shows(order, { status: 'DELIVERED', paymentMethod: 'CASH', paymentStatus: 'PAID' });
  expect(await refunds()).toEqual([13000]);
});

test('paid twice on two pages: one is given back, and the order stays paid', async () => {
  const { user: owner } = await invite('owner@test.example', 'owner');
  const order = await card();
  const refs = [await open(order), await open(order)];
  expect([await report(refs[0] ?? ''), await report(refs[1] ?? '')]).toEqual(['DONE', 'REFUND_NEEDED']);
  await shows(order, PAID);
  const list = await listRefunds();
  expect(list).toMatchObject([{ orderId: order.id, number: order.number, amountFils: 13000 }]);
  const giveBack = async (id = '') => (await giveBackPayment(db, id, owner.id, NOW)).ok;
  const [paying] = await db.payment.findMany({ where: { orderId: order.id, id: { not: list[0]?.id } } });
  expect(await giveBack(paying?.id)).toBe(false); // this one pays the order
  expect(await giveBack('nobody-knows')).toBe(false);
  expect([await giveBack(list[0]?.id), await giveBack(list[0]?.id)]).toEqual([true, false]);
  await shows(order, PAID);
  expect(await refunds()).toEqual([]);
  // Cancelled later, the other one has to go back too
  await cancelByCustomer(db, order.token, NOW);
  expect(await refunds()).toEqual([13000]);
  expect([await listRefunds(order.id), await listRefunds('nobody-knows')]).toMatchObject([[{}], []]);
  await shows(order, { status: 'CANCELLED', paymentStatus: 'PAID' });
  expect(await giveBack(paying?.id)).toBe(true);
  await shows(order, { status: 'CANCELLED', paymentStatus: 'REFUNDED' });
  const { events } = await readOrder(order.id);
  expect(events.at(-1)).toMatchObject({ type: 'PAYMENT', by: 'TEAM', actorId: owner.id, failed: false });
  await removePeople();
});

test('before an order is let go its page is closed. Was the customer faster, it is an order', async () => {
  const close = vi.spyOn(provider, 'close').mockResolvedValue('PAID');
  const [first, second, third] = [await card(), await card(), await card()];
  for (const order of [first, second, third]) await open(order);

  expect(await changeOrder(db, first.token, NOW)).toBe('ORDERED');
  expect(await switchToCash(db, second.token, NOW)).toEqual({ ok: false, error: { code: 'NOT_FOUND' } });
  await expireUnpaidOrders(db, OVER);
  for (const order of [first, second, third]) await shows(order, PAID);
  expect([close.mock.calls.length, await stock()]).toEqual([3, 0]);
});

test('a declined card, then another one on the same page in the moment in which it is closed: paid in full', async () => {
  vi.spyOn(provider, 'close').mockResolvedValue('PAID');
  const order = await card();
  await report(await open(order), 'FAILED', 0);
  expect(await closePayments(db, order.id, NOW)).toBe('PAID');
  await shows(order, PAID);
  expect(await refunds()).toEqual([]);
});

test('every page that is still open is closed, also one with a declined card, and no other', async () => {
  const close = vi.spyOn(provider, 'close');
  const order = await card();
  const refs = [await open(order), await open(order)];
  await report(refs[0] ?? '', 'FAILED');
  expect(await closePayments(db, order.id, NOW)).toBe('CLOSED');
  expect(close.mock.calls.flat().sort()).toEqual(refs.toSorted());
  await report(refs[1] ?? '');
  close.mockClear();
  await closePayments(db, order.id, NOW);
  expect(close.mock.calls).toEqual([[refs[0]]]);
});

test('"Change order": free, or already an order', async () => {
  const order = await card();
  expect(await changeOrder(db, 'nobody-knows', NOW)).toBe('FREE');
  expect(await changeOrder(db, order.token, NOW)).toBe('FREE');
  expect((await readOrder(order.id)).events.at(-1)).toMatchObject({ by: 'CUSTOMER', toStatus: 'CANCELLED' });
  expect(await changeOrder(db, order.token, NOW)).toBe('FREE'); // Back once more
  expect(await changeOrder(db, (await givenOrder([line(box)])).token, NOW)).toBe('ORDERED');
});

test('nothing is paid or changed once the time is over, and nobody gets a fourth open cash order', async () => {
  const order = await card();
  const gone = { ok: false, error: { code: 'NOT_FOUND' } };
  for (const token of [order.token, 'nobody-knows']) {
    expect(await startPayment(db, token, OVER)).toEqual(gone);
    expect(await switchToCash(db, token, OVER)).toEqual(gone);
  }
  await db.product.update({ where: { id: box.id }, data: { stock: 10 } });
  for (let n = 0; n < 3; n++) await givenOrder([line(box)]);
  expect(await switchToCash(db, order.token, NOW)).toEqual({ ok: false, error: { code: 'TOO_MANY_OPEN_ORDERS' } });
  await shows(order, { status: 'AWAITING_PAYMENT' });
});

test('the time is over: only then, only for those that wait, and one that breaks does not stop the others', async () => {
  const [first, second, cash] = [await card(), await card(), await givenOrder([line(box)])];
  await open(first);
  await open(second);
  await expireUnpaidOrders(db, new Date(OVER.getTime() - 1));
  await shows(first, { status: 'AWAITING_PAYMENT' });

  vi.spyOn(provider, 'close').mockRejectedValueOnce(new Error('the gateway does not answer'));
  await expireUnpaidOrders(db, OVER);
  const states = [await readOrder(first.id), await readOrder(second.id)].map(({ status }) => status);
  expect(states.toSorted()).toEqual(['AWAITING_PAYMENT', 'CANCELLED']);
  await expireUnpaidOrders(db, OVER);
  await shows(first, { status: 'CANCELLED' });
  await shows(second, { status: 'CANCELLED' });
  await shows(cash, { status: 'NEW' });
  expect(await stock()).toBe(2);
});

test('whoever reads one order lets go of this one only', async () => {
  const [first, second] = [await card(), await card()];
  await expireUnpaidOrders(db, OVER, first.id);
  await shows(first, { status: 'CANCELLED' });
  await shows(second, { status: 'AWAITING_PAYMENT' });
});

test('the webhook: closed for a demonstration. Later 200 for what is genuine, and an error is reported again', async () => {
  const request = () => new Request('http://localhost/api/payments/webhook', { method: 'POST' });
  expect((await POST(request())).status).toBe(404);
  const order = await card();
  const ref = await open(order);
  const read = vi.spyOn(provider, 'readWebhook').mockResolvedValue({ ref, amountFils: 13000, result: 'PAID' });
  expect((await POST(request())).status).toBe(200);
  await shows(order, PAID);
  read.mockRejectedValue(new Error('broken'));
  expect((await POST(request())).status).toBe(500);
});

test('paid in the moment in which the time is over: paid with its boxes, or cancelled, never something between', async ({
  skip,
}) => {
  skip(await isStandIn(), 'needs a real PostgreSQL');
  for (let n = 0; n < 20; n++) {
    const order = await card();
    const ref = await open(order);
    await Promise.all([report(ref), expireUnpaidOrders(db, OVER)]);
    await shows(order, PAID); // too late it comes back, because the boxes are there
    expect(await stock()).toBe(2);
    await cancelByCustomer(db, order.token, NOW);
  }
});
