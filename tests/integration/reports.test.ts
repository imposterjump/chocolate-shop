import { afterAll, beforeEach, expect, test } from 'vitest';
import { OrderStatus } from '@/generated/prisma/enums';
import { addDays } from '@/lib/dates';
import type { CartLine } from '@/lib/types';
import { db } from '@/server/db';
import { countClients } from '@/server/queries/clients';
import { countSold } from '@/server/queries/items';
import { getAttention, getFigures, getSold } from '@/server/queries/reports';
import { NOWHERE } from '@/server/services/customers';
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
  Object.fromEntries((await getFigures('30', now)).sold.flatMap(({ at, fils }) => (fils ? [[at, fils]] : [])));

test('an order counts on its day in Dubai, also around midnight', async () => {
  await order('2026-12-26T23:59');
  await order('2026-12-27T00:01');
  await order('2026-12-27T21:00'); // the evening in Dubai, the afternoon of the server
  expect(await sold()).toEqual({ '2026-12-26': 13_000, '2026-12-27': 26_000 });
});

test.each([
  ['today', '2026-12-27', '2026-12-28'],
  ['7', '2026-12-21', '2026-12-22'],
  ['30', '2026-11-28', '2026-11-29'],
  ['90', '2026-09-29', '2026-09-30'],
] as const)('%s: from midnight of its first day until now', async (period, before, first) => {
  await order(`${before}T23:59`);
  await order(`${first}T00:00`);
  await order('2026-12-28T13:59');
  const { sold, ...figures } = await getFigures(period, NOW);
  expect(figures).toMatchObject({ orders: 2, fils: 26_000 });
  expect(await getSold(period, NOW)).toMatchObject([{ sold: 2, orders: 2, fils: 20_000 }]);
  if (period === 'today') return;
  expect(sold).toHaveLength(Number(period));
  expect(sold[0]).toEqual({ at: first, fils: 13_000 });
  expect(sold[1]).toEqual({ at: addDays(first, 1), fils: 0 });
  expect(sold.at(-1)).toEqual({ at: '2026-12-28', fils: 13_000 });
});

test('today is shown by its hours, those that have begun', async () => {
  await order('2026-12-28T00:10');
  await order('2026-12-28T13:59');
  await order('2026-12-28T13:00');
  const { unit, sold } = await getFigures('today', NOW);
  expect(unit).toBe('hour');
  expect(sold).toHaveLength(15); // it is 2 pm
  expect([sold[0], sold[13], sold[14]]).toEqual([
    { at: '00', fils: 13_000 },
    { at: '13', fils: 26_000 },
    { at: '14', fils: 0 },
  ]);
});

test('"All" begins with the first order: in its first days a shop sees days, later months', async () => {
  expect(await getFigures('all', NOW)).toMatchObject({ unit: 'hour', orders: 0, fils: 0 });
  await order('2026-12-24T23:30');
  const young = await getFigures('all', NOW);
  expect([young.unit, young.sold.length, young.sold[0]]).toEqual(['day', 5, { at: '2026-12-24', fils: 13_000 }]);
  await order('2026-09-30T00:00'); // the 90th day
  expect(await getFigures('all', NOW)).toMatchObject({ unit: 'day', orders: 2 });
  await order('2026-09-29T23:59');
  const old = await getFigures('all', NOW);
  expect(old.unit).toBe('month');
  expect(old.sold).toEqual([
    { at: '2026-09', fils: 26_000 },
    { at: '2026-10', fils: 0 },
    { at: '2026-11', fils: 0 },
    { at: '2026-12', fils: 13_000 },
  ]);
  expect(await getSold('all', NOW)).toMatchObject([{ sold: 3 }]);
});

test('compared with the days before until the same time, because today is not over', async () => {
  await order('2026-12-14T23:59'); // before the time before
  await order('2026-12-15T00:00');
  await order('2026-12-21T13:59');
  await order('2026-12-21T14:01'); // a week ago nobody could have seen it at this time
  const { id } = await order('2026-12-18T12:00');
  await move(id, 'NEW', 'CANCELLED');
  await order('2026-12-22T00:00');
  await order('2026-12-27T13:59', [line(box, 2)]);
  await order('2026-12-27T14:01');
  expect(await getFigures('7', NOW)).toMatchObject({ before: 26_000, fils: 49_000, orders: 3 });
  expect(await getFigures('today', NOW)).toMatchObject({ before: 23_000, fils: 0 });
  expect(await getFigures('all', NOW)).toMatchObject({ before: 0, orders: 8 });
});

test('a young shop is not compared with days on which it was not open yet', async () => {
  await order('2026-12-15T23:00'); // 14 days would be from the 15th on
  await order('2026-12-20T10:00');
  expect((await getFigures('7', NOW)).before).toBe(26_000);
  expect((await getFigures('30', NOW)).before).toBe(0);
  await db.order.updateMany({ where: { placedAt: { lt: dubai('2026-12-16T00:00') } }, data: { placedAt: NOW } });
  await order('2026-12-16T00:00');
  expect((await getFigures('7', NOW)).before).toBe(0);
});

test('cancelled and unpaid is an order, but no sale. Taken on again, it counts on its first day', async () => {
  const { id } = await order('2026-12-24T10:00');
  const waiting = await order('2026-12-24T11:00');
  await db.order.update({ where: { id: waiting.id }, data: { status: 'AWAITING_PAYMENT', paymentMethod: 'CARD' } });
  expect(await sold()).toEqual({ '2026-12-24': 13_000 });
  await move(id, 'NEW', 'CANCELLED');
  expect(await sold()).toEqual({});
  const figures = await getFigures('7', NOW);
  expect(figures).toMatchObject({ fils: 0, orders: 2, averageFils: 0 });
  expect((['NEW', 'AWAITING_PAYMENT', 'CANCELLED'] as const).map(figures.inStatus)).toEqual([0, 1, 1]);
  expect(await getSold('7', NOW)).toMatchObject([{ sold: 0, orders: 0, fils: 0 }]);
  await move(id, 'CANCELLED', 'NEW');
  expect(await sold()).toEqual({ '2026-12-24': 13_000 });
});

test('the pieces add up to all orders, and the average is over the sales, in whole dirhams', async () => {
  await order('2026-12-28T00:10');
  await order('2026-12-28T13:00', [line(box, 2)]);
  await order('2026-12-25T10:00', [line(await givenItem(50))]);
  await move((await order('2026-12-25T11:00', [line(box, 9)])).id, 'NEW', 'CANCELLED');
  const figures = await getFigures('7', NOW);
  expect(figures).toMatchObject({ fils: 44_000, orders: 4, averageFils: 14_700 }); // 146.666…
  const pieces = Object.values(OrderStatus).map(figures.inStatus);
  expect(pieces.reduce((sum, one) => sum + one, 0)).toBe(figures.orders);
});

test('clients of a time are those who ordered in it or came in it. Under "All" it is everybody in their list', async () => {
  const client = (name: string, createdAt: Date) =>
    db.customer.create({ data: { name, email: `${name}@test.example`, createdAt } });
  await order('2026-12-23T10:00');
  await order('2026-12-10T10:00');
  await move((await order('2026-12-24T10:00')).id, 'NEW', 'CANCELLED');
  await db.customer.updateMany({ data: { createdAt: dubai('2026-12-01T10:00') } });
  await client('new', dubai('2026-12-22T00:00'));
  await client('old', dubai('2026-12-21T23:59'));
  await db.customer.create({ data: { name: '–', email: `deleted-1${NOWHERE}`, createdAt: NOW } });
  expect(await getFigures('7', NOW)).toMatchObject({ clients: 2, newClients: 1 });
  expect(await getFigures('today', NOW)).toMatchObject({ clients: 0, newClients: 0 });
  await client('first', dubai('2020-01-01T00:00')); // had an account before anybody ordered
  const { clients } = await getFigures('all', NOW);
  expect(clients).toBe(6);
  expect(clients).toBe((await countClients(NOW, 30)).all);
});

test('a new shop has every day and zeros', async () => {
  const { sold, ...figures } = await getFigures('90', NOW);
  expect(sold).toHaveLength(90);
  expect(figures).toMatchObject({ fils: 0, before: 0, orders: 0, averageFils: 0, clients: 0, newClients: 0 });
  await db.product.deleteMany();
  expect(await getSold('90', NOW)).toEqual([]);
  expect(await getAttention(NOW)).toEqual({ late: [], stock: [], mails: [], refunds: [] });
});

test('sold: boxes with their extras, and in how many orders. Two lines of the same one are one order', async () => {
  const other = await givenItem(50, { stock: 1000 });
  await order('2026-12-28T10:00', [line(box, 2), line(box, 1, { extras: [{ extraId: ribbon }] }), line(other)]);
  await order('2026-12-28T11:00', [line(box)]);
  await order('2026-12-10T11:00', [line(other, 20)]); // before the 7 days
  const never = await givenItem(10, { stock: 0 });
  const items = await getSold('7', NOW);
  expect(items.map(({ id, sold, orders, fils, stock }) => [id, sold, orders, fils, stock])).toEqual([
    [box.id, 4, 2, 41_000, 996],
    [other.id, 1, 1, 5000, 979],
    [never.id, 0, 0, 0, 0],
  ]);
  expect((await getSold('30', NOW))[0]?.id).toBe(other.id);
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
  expect((await getSold('30', NOW)).map(({ id }) => id)).toEqual([box.id]);
  expect(await getSold('7', NOW)).toEqual([]);
});

test('an order whose time is over and that nobody has closed needs attention, the longest first', async () => {
  const due = async (status: OrderStatus, dueUntil: Date) => {
    const { id, number } = await order('2026-12-20T10:00');
    const dueFrom = new Date(dueUntil.getTime() - 3_600_000);
    await db.order.update({ where: { id }, data: { status, dueFrom, dueUntil } });
    return number;
  };
  const [now, soon] = [NOW, new Date(NOW.getTime() + 60_000)];
  const late = [await due('PREPARING', now), await due('NEW', dubai('2026-12-27T21:00'))];
  late.push(await due('OUT_FOR_DELIVERY', dubai('2026-12-26T21:00')));
  await due('NEW', soon);
  for (const status of ['AWAITING_PAYMENT', 'DELIVERED', 'CANCELLED'] as const) await due(status, now);
  expect((await getAttention(NOW)).late).toEqual(late.toReversed());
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
