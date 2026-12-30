import { afterAll, beforeEach, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import type { CartLine } from '@/lib/types';
import { db } from '@/server/db';
import { countSold } from '@/server/queries/items';
import { getAttention, getFigures, getMostOrdered } from '@/server/queries/reports';
import { changeStatus } from '@/server/services/status';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, SARA } from './shop';

// What the owner reads on the dashboard. NOW is 28 December, 2 pm in Dubai

let box: { id: string };
let ribbon: string; // an extra for 10
let someone = 0; // nobody may have that many open orders
beforeEach(async () => {
  ({ ribbon } = await givenShop());
  box = await givenItem(100, { stock: 1000 });
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

const dubai = (time: string) => new Date(`${time}:00+04:00`);
/** An order placed at this time in Dubai: 100 for the box, 30 for the delivery. */
async function order(at: string, lines: CartLine[] = [line(box)]) {
  const phone = `+97150${1_000_000 + ++someone}`;
  const { id } = await givenOrder(lines, { contact: { ...SARA, email: `${someone}@test.example`, phone } });
  return db.order.update({ where: { id }, data: { placedAt: dubai(at) } });
}
const move = async (id: string, expected: OrderStatus, to: OrderStatus) => {
  const answer = await changeStatus(db, { orderId: id, expected, to, by: { type: 'SYSTEM' }, now: NOW });
  expect(answer.ok).toBe(true);
};
/** Only the days on which something was sold. */
const sold = async (now = NOW) =>
  Object.fromEntries((await getFigures(14, now)).days.flatMap(({ day, fils }) => (fils ? [[day, fils]] : [])));

test('an order counts on its day in Dubai, also around midnight', async () => {
  await order('2026-12-26T23:59');
  await order('2026-12-27T00:01');
  await order('2026-12-27T21:00'); // the evening in Dubai, the afternoon of the server
  expect(await sold()).toEqual({ '2026-12-26': 13_000, '2026-12-27': 26_000 });
});

test('a period begins with midnight of its first day and ends with today', async () => {
  await order('2026-12-14T23:59');
  await order('2026-12-15T00:00');
  await order('2026-12-28T13:59');
  const { days } = await getFigures(14, NOW);
  expect(days).toHaveLength(14);
  expect(days[0]).toEqual({ day: '2026-12-15', fils: 13_000, orders: 1 });
  expect(days[1]).toEqual({ day: '2026-12-16', fils: 0, orders: 0 });
  expect(days.at(-1)).toEqual({ day: '2026-12-28', fils: 13_000, orders: 1 });
  expect((await getFigures(30, NOW)).orders).toBe(3);
});

test('cancelled and unpaid is no sale. Taken on again, an order counts on its first day', async () => {
  const { id } = await order('2026-12-20T10:00');
  const waiting = await order('2026-12-20T11:00');
  await db.order.update({ where: { id: waiting.id }, data: { status: 'AWAITING_PAYMENT', paymentMethod: 'CARD' } });
  expect(await sold()).toEqual({ '2026-12-20': 13_000 });
  await move(id, 'NEW', 'CANCELLED');
  expect(await sold()).toEqual({});
  const figures = await getFigures(14, NOW);
  expect(figures).toMatchObject({ fils: 0, orders: 0, averageFils: 0 });
  expect((['NEW', 'AWAITING_PAYMENT', 'CANCELLED'] as const).map(figures.inStatus)).toEqual([0, 1, 1]);
  expect((await getMostOrdered(14, NOW))[0]).toMatchObject({ sold: 0, orders: 0, fils: 0 });
  await move(id, 'CANCELLED', 'NEW');
  expect(await sold()).toEqual({ '2026-12-20': 13_000 });
});

test('the numbers on top: today, the period, the average in coins there are, and the clients', async () => {
  await order('2026-12-28T00:10');
  await order('2026-12-28T13:00', [line(box, 2)]);
  await order('2026-12-20T10:00', [line(await givenItem(50))]);
  await db.customer.updateMany({ data: { createdAt: dubai('2026-12-01T10:00') } });
  await db.customer.create({ data: { name: 'new', email: 'new@test.example', createdAt: dubai('2026-12-15T00:00') } });
  const figures = await getFigures(14, NOW);
  expect(figures).toMatchObject({
    today: { fils: 36_000, orders: 2 },
    fils: 44_000,
    orders: 3,
    averageFils: 14_675, // 146.666…
    clients: 4,
    newClients: 1,
  });
  expect(figures.inStatus('NEW')).toBe(figures.orders);
  expect((await getFigures(30, NOW)).newClients).toBe(4);
});

test('a new shop has every day and zeros', async () => {
  const { days, ...figures } = await getFigures(90, NOW);
  expect(days).toHaveLength(90);
  const zeros = { today: { fils: 0, orders: 0 }, fils: 0, orders: 0, averageFils: 0, clients: 0, newClients: 0 };
  expect(figures).toMatchObject(zeros);
  await db.product.deleteMany();
  expect(await getMostOrdered(90, NOW)).toEqual([]);
  expect(await getAttention(NOW)).toEqual({ stock: [], mails: [], refunds: [] });
});

test('most ordered: boxes with their extras, and in how many orders. Two lines of the same one are one order', async () => {
  const other = await givenItem(50, { stock: 1000 });
  await order('2026-12-28T10:00', [line(box, 2), line(box, 1, { extras: [{ extraId: ribbon }] }), line(other)]);
  await order('2026-12-28T11:00', [line(box)]);
  await order('2026-12-10T11:00', [line(other, 20)]); // before the 14 days
  const never = await givenItem(10);
  expect((await getMostOrdered(14, NOW)).map(({ id, sold, orders, fils }) => [id, sold, orders, fils])).toEqual([
    [box.id, 4, 2, 41_000],
    [other.id, 1, 1, 5000],
    [never.id, 0, 0, 0],
  ]);
  expect((await getMostOrdered(30, NOW))[0]?.id).toBe(other.id);
});

test('one chocolate counts since the beginning, without what was cancelled or never paid', async () => {
  expect(await countSold(box.id)).toEqual({ sold: 0, orders: 0 });
  await order('2024-02-29T10:00', [line(box, 2), line(box, 1, { extras: [{ extraId: ribbon }] })]);
  await order('2026-12-28T10:00', [line(box), line(await givenItem(50), 5)]);
  await move((await order('2026-12-28T10:00', [line(box, 7)])).id, 'NEW', 'CANCELLED');
  const waiting = await order('2026-12-28T11:00', [line(box, 9)]);
  await db.order.update({ where: { id: waiting.id }, data: { status: 'AWAITING_PAYMENT', paymentMethod: 'CARD' } });
  expect(await countSold(box.id)).toEqual({ sold: 4, orders: 2 });
});

test('a chocolate that was removed stays in the list as long as it was sold', async () => {
  await order('2026-12-10T11:00');
  await db.product.update({ where: { id: box.id }, data: { archivedAt: NOW, isVisible: false } });
  expect((await getMostOrdered(30, NOW)).map(({ id }) => id)).toEqual([box.id]);
  expect(await getMostOrdered(14, NOW)).toEqual([]);
});

test('what runs out needs attention, the sold-out ones first, and nothing that is not in the shop', async () => {
  const [few, none] = [await givenItem(50, { stock: 3, lowStockAt: 3 }), await givenItem(50, { stock: 0 })];
  await givenItem(50, { stock: 4, lowStockAt: 3 });
  await givenItem(50, { stock: 0, isVisible: false });
  await givenItem(50, { stock: 0, archivedAt: NOW });
  const { stock } = await getAttention(NOW);
  expect(stock.map(({ id, stock }) => [id, stock])).toEqual([
    [none.id, 0],
    [few.id, 3],
  ]);
});

test('an email that has failed needs attention until it is sent, or is not true any more', async () => {
  const { id, number } = await order('2026-12-28T10:00');
  const mail = (message: string, failed: boolean, at: string) =>
    db.orderEvent.create({
      data: { orderId: id, type: 'NOTIFICATION', by: 'SYSTEM', message, failed, createdAt: dubai(at) },
    });
  const mails = async (now = NOW) => (await getAttention(now)).mails;
  await mail('received', false, '2026-12-28T10:00');
  await mail('team', true, '2026-12-28T10:00');
  expect(await mails()).toEqual([number]);
  await mail('received', false, '2026-12-28T10:05'); // another one
  expect(await mails()).toEqual([number]);
  await mail('team', false, '2026-12-28T10:10');
  expect(await mails()).toEqual([]);
  await mail('received', true, '2026-12-28T10:15');
  expect(await mails()).toEqual([number]);
  expect(await mails(dubai('2027-01-10T23:00'))).toEqual([number]);
  expect(await mails(dubai('2027-01-11T00:00'))).toEqual([]); // the 15th day
  await db.order.update({ where: { id }, data: { status: 'CANCELLED' } });
  expect(await mails()).toEqual([]); // nobody needs "We have your order" now
  await mail('cancelled', true, '2026-12-28T10:20');
  expect(await mails()).toEqual([number]);
  await db.order.update({ where: { id }, data: { status: 'DELIVERED' } });
  await mail('delivered', true, '2026-12-28T10:25');
  expect(await mails()).toEqual([]); // they have it
});

test('a card that was declined is no email, and money to give back needs attention', async () => {
  const { id, number, totalFils } = await order('2026-12-28T10:00');
  await db.orderEvent.create({ data: { orderId: id, type: 'PAYMENT', by: 'SYSTEM', failed: true, createdAt: NOW } });
  expect(await getAttention(NOW)).toMatchObject({ mails: [], refunds: [] });
  await db.payment.create({
    data: { orderId: id, provider: 'demo', providerRef: 'ref', amountFils: totalFils, status: 'PAID' },
  });
  expect((await getAttention(NOW)).refunds).toMatchObject([{ number, amountFils: totalFils }]); // it is paid in cash
});
