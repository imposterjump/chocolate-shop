import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import type { Actor } from '@/lib/types';
import { db } from '@/server/db';
import { cancelByCustomer, changeStatus } from '@/server/services/status';
import { closeShop, givenCode, givenItem, givenOrder, givenShop, late, line, NOW, PICKUP, readOrder } from './shop';

const TEAM: Actor = { type: 'TEAM', userId: 'mona' };
const LATE = new Date('2026-12-29T15:00:00Z'); // the end of the time that every order here has
const LATER = { day: '2026-12-30', windowId: 'morning' };
let box: { id: string };

beforeAll(async () => {
  await db.user.create({ data: { id: 'mona', name: 'Mona', email: 'mona@example.com' } });
});
beforeEach(async () => {
  await givenShop();
  box = await givenItem(100, { nameEn: 'Rose' });
});
afterAll(async () => {
  await closeShop();
  await db.user.delete({ where: { id: 'mona' } });
  await db.$disconnect();
});

type More = Partial<Parameters<typeof changeStatus>[1]>;
type Order = { id: string; status: OrderStatus };
/** From the status it has to the next one, by somebody of the team. */
const move = async ({ id }: Order, to: OrderStatus, more: More = {}) => {
  const { status: expected } = await db.order.findUniqueOrThrow({ where: { id } });
  const answer = await changeStatus(db, { orderId: id, expected, to, by: TEAM, now: NOW, ...more });
  return answer.ok ? answer.data.told : answer.error;
};
const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: box.id } })).stock;

test('the normal way of a cash order, and every step is written down', async () => {
  const order = await givenOrder([line(box, 2)]);
  await move(order, 'PREPARING', { note: 'With care' });
  await move(order, 'OUT_FOR_DELIVERY');
  await move(order, 'DELIVERED', { now: LATE });
  const { events, ...now } = await readOrder(order.id);
  expect(now).toMatchObject({ status: 'DELIVERED', deliveredAt: LATE, paymentStatus: 'PAID', cancelledAt: null });
  expect(events.slice(1)).toMatchObject([
    { type: 'STATUS', by: 'TEAM', actorId: 'mona', fromStatus: 'NEW', toStatus: 'PREPARING', message: 'With care' },
    { fromStatus: 'PREPARING', toStatus: 'OUT_FOR_DELIVERY', message: null },
    { fromStatus: 'OUT_FOR_DELIVERY', toStatus: 'DELIVERED', createdAt: LATE },
  ]);
  expect(await stock()).toBe(8);
});

test('cancelled, the boxes come back, also for an item that was removed meanwhile, and once only', async () => {
  const order = await givenOrder([line(box, 2), line(box, 1, { inscription: 'Sara' })]);
  await db.product.update({ where: { id: box.id }, data: { archivedAt: NOW } });
  expect(await stock()).toBe(7);
  expect(await move(order, 'CANCELLED')).toEqual([]);
  expect(await stock()).toBe(10);
  expect(await move(order, 'CANCELLED', { expected: 'NEW' })).toMatchObject({ code: 'STATUS_CHANGED' });
  expect(await stock()).toBe(10);
  expect(await readOrder(order.id)).toMatchObject({ status: 'CANCELLED', cancelledAt: NOW, paymentStatus: 'UNPAID' });
});

test('whoever is slower is told who was faster, and changes nothing', async () => {
  const order = await givenOrder([line(box)]);
  await move(order, 'PREPARING');
  const time = NOW.toISOString();
  const byMona = { code: 'STATUS_CHANGED', details: { by: 'TEAM', name: 'Mona', time } };
  expect(await move(order, 'CANCELLED', { expected: 'NEW' })).toEqual(byMona);
  expect(await stock()).toBe(9);

  const other = await givenOrder([line(box)]);
  await cancelByCustomer(db, other.token, NOW);
  const bySara = { code: 'STATUS_CHANGED', details: { by: 'CUSTOMER', name: 'Sara', time } };
  expect(await move(other, 'PREPARING', { expected: 'NEW' })).toEqual(bySara);
});

test('brought back, the boxes are taken again, or it is refused with the name of the item', async () => {
  const order = await givenOrder([line(box, 4)]);
  await move(order, 'CANCELLED');
  await db.product.update({ where: { id: box.id }, data: { stock: 3, nameAr: 'الورد' } });
  const tooFew = { code: 'OUT_OF_STOCK', details: { name: 'الورد', count: 3 } };
  expect(await move(order, 'NEW', { locale: 'ar' })).toEqual(tooFew);
  expect(await readOrder(order.id)).toMatchObject({ status: 'CANCELLED', cancelledAt: NOW });
  await db.product.update({ where: { id: box.id }, data: { stock: 5 } });
  expect(await move(order, 'PREPARING')).toEqual([]);
  expect(await readOrder(order.id)).toMatchObject({ status: 'PREPARING', cancelledAt: null });
  expect(await stock()).toBe(1);
});

test('a full time and a code that is used up do not stop the team, but it is told', async () => {
  await db.timeWindow.update({ where: { id: 'afternoon' }, data: { maxOrders: 1 } });
  await givenCode('ONCE', { usageLimit: 1 });
  const omar = { name: 'Omar', email: 'omar@example.com', phone: '+971509876543' };
  await move(await givenOrder([line(box)], { code: 'ONCE' }), 'CANCELLED'); // does not count as a use
  const first = await givenOrder([line(box)], { code: 'ONCE' });
  await move(first, 'CANCELLED');
  expect(await move(first, 'NEW')).toEqual([]); // nobody has taken its place
  await move(first, 'CANCELLED');
  await givenOrder([line(box)], { code: 'ONCE', contact: omar });
  expect(await move(first, 'NEW')).toEqual(['SLOT_FULL', 'CODE_LIMIT']);
  expect((await readOrder(first.id)).status).toBe('NEW');
});

test('a pickup goes the same way and takes no place, also when it comes back', async () => {
  await givenOrder([line(box)]);
  await givenOrder([line(box)]);
  const order = await givenOrder([line(box)], { to: PICKUP });
  await db.timeWindow.update({ where: { id: 'afternoon' }, data: { maxOrders: 1 } }); // more than full
  for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'CANCELLED', 'NEW', 'DELIVERED'] as const) {
    expect(await move(order, to)).toEqual([]);
  }
  await db.branch.updateMany({ data: { isActive: false } }); // closed meanwhile, but this one still gets a new time
  expect(await move(order, 'PREPARING', { when: LATER })).toEqual([]);
  expect(await readOrder(order.id)).toMatchObject({ windowId: 'morning', branchId: 'quoz' });
});

test('back from the road or from the door it needs a new time, and the money is open again', async () => {
  const order = await givenOrder([line(box)]);
  await move(order, 'OUT_FOR_DELIVERY');
  await move(order, 'DELIVERED');
  const missing = { code: 'VALIDATION', field: 'when' };
  expect(await move(order, 'PREPARING')).toEqual(missing);
  const over = { day: '2026-12-28', windowId: 'morning' }; // ended an hour ago
  expect(await move(order, 'PREPARING', { when: over })).toEqual({ code: 'SLOT_UNAVAILABLE' });
  expect(await move(order, 'PREPARING', { when: { ...LATER, windowId: 'night' } })).toEqual({
    code: 'SLOT_UNAVAILABLE',
  });
  expect((await readOrder(order.id)).status).toBe('DELIVERED');

  // The team may also take a time that is too soon for a customer
  const today = { day: '2026-12-28', windowId: 'afternoon' };
  expect(await move(order, 'PREPARING', { when: today })).toEqual([]);
  expect(await readOrder(order.id)).toMatchObject({
    status: 'PREPARING',
    deliveredAt: null,
    paymentStatus: 'UNPAID',
    dueFrom: new Date('2026-12-28T12:00:00Z'),
    dueUntil: LATE_TODAY,
    timeChangedAt: NOW,
  });
});
const LATE_TODAY = new Date('2026-12-28T15:00:00Z');

test('a new time that is full is told, and one that nobody asked for is not used', async () => {
  await db.timeWindow.update({ where: { id: 'morning' }, data: { maxOrders: 1 } });
  await givenOrder([line(box)], { when: LATER });
  const order = await givenOrder([line(box)]);
  await move(order, 'PREPARING', { when: LATER });
  expect(await readOrder(order.id)).toMatchObject({ windowId: 'afternoon', timeChangedAt: null });
  await move(order, 'OUT_FOR_DELIVERY');
  expect(await move(order, 'NEW', { when: LATER })).toEqual(['SLOT_FULL']);
});

test('back on the road and the same time once more: for the customer nothing has changed', async () => {
  const order = await givenOrder([line(box)]);
  await move(order, 'OUT_FOR_DELIVERY');
  await move(order, 'PREPARING', { when: { day: '2026-12-29', windowId: 'afternoon' } });
  expect(await readOrder(order.id)).toMatchObject({ dueFrom: order.dueFrom, timeChangedAt: null });
});

test('late and cancelled: it comes back with a new time only, but may be marked as delivered', async () => {
  const [first, second] = [await givenOrder([line(box)]), await givenOrder([line(box)])];
  await move(first, 'CANCELLED');
  await move(second, 'CANCELLED');
  const justInTime = new Date(LATE.getTime() - 1);
  expect(await move(first, 'NEW', { now: justInTime })).toEqual([]);
  expect(await move(second, 'NEW', { now: LATE })).toEqual({ code: 'VALIDATION', field: 'when' });
  expect(await move(second, 'DELIVERED', { now: LATE })).toEqual([]);
  expect(await readOrder(second.id)).toMatchObject({ paymentStatus: 'PAID', deliveredAt: LATE });
});

test('BR-29: a card order that nobody paid becomes a cash order when the team takes it on', async () => {
  const order = await givenOrder([line(box)], { payment: 'CARD' });
  expect(await move(order, 'PREPARING')).toEqual([]);
  const cash = { paymentMethod: 'CASH', paymentStatus: 'UNPAID', paymentExpiresAt: null };
  expect(await readOrder(order.id)).toMatchObject({ status: 'PREPARING', ...cash });

  const paid = await givenOrder([line(box)], { payment: 'CARD' });
  await db.order.update({ where: { id: paid.id }, data: { status: 'NEW', paymentStatus: 'PAID' } });
  await move(paid, 'CANCELLED');
  await move(paid, 'NEW');
  await move(paid, 'DELIVERED');
  expect(await readOrder(paid.id)).toMatchObject({ paymentMethod: 'CARD', paymentStatus: 'PAID' });
});

test('nobody chooses "waiting for payment", cancels what was delivered, or changes an order that does not exist', async () => {
  const order = await givenOrder([line(box)]);
  const wrong = { code: 'VALIDATION', field: 'to' };
  expect(await move(order, 'AWAITING_PAYMENT')).toEqual(wrong);
  expect(await move(order, 'NEW')).toEqual(wrong);
  await move(order, 'DELIVERED');
  expect(await move(order, 'CANCELLED')).toEqual(wrong); // it goes back a step first (FR-AOR-12)
  expect(await readOrder(order.id)).toMatchObject({ status: 'DELIVERED', cancelledAt: null });
  expect(await stock()).toBe(9);
  const nobody = { orderId: 'nobody-knows', expected: 'NEW', to: 'PREPARING', by: TEAM, now: NOW } as const;
  expect(await changeStatus(db, nobody)).toEqual({ ok: false, error: { code: 'NOT_FOUND' } });
});

test('a customer cancels until the team begins', async () => {
  const open = await givenOrder([line(box)]);
  expect(await cancelByCustomer(db, open.token, NOW)).toEqual({
    ok: true,
    data: { orderId: open.id, wasPlaced: true },
  });
  expect((await readOrder(open.id)).events.at(-1)).toMatchObject({ by: 'CUSTOMER', actorId: null });
  const waiting = await givenOrder([line(box)], { payment: 'CARD' });
  expect(await cancelByCustomer(db, waiting.token, NOW)).toMatchObject({ ok: true, data: { wasPlaced: false } });
  expect(await stock()).toBe(10);

  const begun = await givenOrder([line(box)]);
  await move(begun, 'PREPARING');
  const tooLate = { ok: false, error: { code: 'TOO_LATE' } }; // and not a word about who has begun
  expect(await cancelByCustomer(db, begun.token, NOW)).toEqual(tooLate);
  const unknown = { ok: false, error: { code: 'NOT_FOUND' } };
  expect(await cancelByCustomer(db, open.token, NOW)).toEqual(unknown); // cancelled already, its page says so
  expect(await cancelByCustomer(db, 'nobody-knows', NOW)).toEqual(unknown);
});

test('changed in the last moment: paid can still be cancelled, begun cannot, and nobody reads who it was', async () => {
  const paid = await givenOrder([line(box)], { payment: 'CARD' });
  const event = { type: 'STATUS', by: 'SYSTEM', toStatus: 'NEW', createdAt: NOW } as const;
  const data = { status: 'NEW', paymentStatus: 'PAID', events: { create: event } } as const;
  const pay = () => db.order.update({ where: { id: paid.id }, data });
  // It is an order now, so its customer has to hear that it is cancelled
  expect(await cancelByCustomer(late(pay), paid.token, NOW)).toMatchObject({ ok: true, data: { wasPlaced: true } });
  expect((await readOrder(paid.id)).status).toBe('CANCELLED');
  expect(await stock()).toBe(10);

  const begun = await givenOrder([line(box)]);
  const answer = await cancelByCustomer(
    late(() => move(begun, 'PREPARING')),
    begun.token,
    NOW,
  );
  expect(answer).toEqual({ ok: false, error: { code: 'TOO_LATE' } });
});

test('T4: cancelled five times at the same moment, the boxes come back once', async () => {
  const order = await givenOrder([line(box, 3)]);
  const answers = await Promise.all([1, 2, 3, 4, 5].map(() => cancelByCustomer(db, order.token, NOW)));
  expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
  expect(await stock()).toBe(10);
});

test('the customer cancels while the team begins: one of the two wins', async () => {
  const rose = await givenItem(100, { stock: 20 }); // every round that the team wins keeps its box
  for (let n = 0; n < 20; n++) {
    const order = await givenOrder([line(rose)], {
      contact: { name: 'Sara', email: `${n}@example.com`, phone: `+9715000000${10 + n}` },
    });
    const [customer, team] = await Promise.all([
      cancelByCustomer(db, order.token, NOW),
      changeStatus(db, { orderId: order.id, expected: 'NEW', to: 'PREPARING', by: TEAM, now: NOW }),
    ]);
    const { status } = await readOrder(order.id);
    if (status === 'CANCELLED') expect(team).toMatchObject({ error: { code: 'STATUS_CHANGED' } });
    else expect([customer, status]).toEqual([{ ok: false, error: { code: 'TOO_LATE' } }, 'PREPARING']);
  }
});
