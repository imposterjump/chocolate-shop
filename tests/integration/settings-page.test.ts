import { afterAll, beforeEach, expect, test } from 'vitest';
import { type SettingsFields, SettingsInput } from '@/lib/settings';
import { db } from '@/server/db';
import { getSettingsToEdit } from '@/server/queries/settings';
import { getTimes } from '@/server/queries/times';
import { placeOrder } from '@/server/services/orders';
import { quoteCart } from '@/server/services/quote';
import { saveSettings } from '@/server/services/settings';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, orderInput, PICKUP, readOrder } from './shop';

beforeEach(async () => {
  await givenShop();
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

const save = (touched: Partial<SettingsFields>) => saveSettings(db, SettingsInput.parse(touched));
const open = async (now = NOW) => (await getSettingsToEdit(now)).fields;

test('a changed fee is in the next quote', async () => {
  const cart = [line(await givenItem(100))];
  await save({ deliveryFeeFils: '45.50', freeDeliveryFromItems: '2' });
  const quote = await quoteCart(db, cart, { isPickup: false, now: NOW });
  expect(quote).toMatchObject({ deliveryFeeFils: 4550, itemsUntilFree: 1 });
});

test('only what is sent changes, and sent twice it is the same', async () => {
  const before = await open();
  const touched = {
    acceptingOrders: false,
    branches: [...before.branches, { ...before.branches[0], id: 'new', nameEn: 'Al Majaz' } as never],
    extras: [
      ...before.extras.map((extra, i) => (i === 0 ? { ...extra, isAvailable: false } : extra)),
      {
        id: 'bow',
        nameEn: 'Silk bow',
        nameAr: 'ربطة حرير',
        priceFils: '5',
        promptEn: 'Which colour?',
        promptAr: 'أي لون؟',
        isAvailable: true,
      },
    ],
    closedDays: ['2099-01-01'],
  };
  await save(touched);
  await save(touched);
  expect(await open()).toEqual({ ...before, ...touched });
  expect(await db.branch.findMany({ select: { position: true }, orderBy: { position: 'asc' } })).toEqual([
    { position: 0 },
    { position: 1 },
  ]);
});

test('a branch and an extra that the page did not know yet stay', async () => {
  const before = await open(); // one owner opens the page, the other one adds something
  const added = { ...before.branches[0], id: 'new', nameEn: 'Al Majaz' } as never;
  await save({ branches: [...before.branches, added] });
  await save({ branches: before.branches.map((branch) => ({ ...branch, isActive: false })) });
  expect((await open()).branches).toMatchObject([{ id: 'quoz', isActive: false }, { id: 'new' }]);
});

test('times: moved, added, and one with an order removed', async () => {
  const box = await givenItem(100);
  const order = await givenOrder([line(box)]);
  expect(order.windowId).toBe('afternoon');
  await save({
    windows: [
      { id: 'morning', from: '09:00', to: '12:00', maxOrders: '3' },
      { id: 'night', from: '20:00', to: '00:00', maxOrders: '' },
    ],
  });
  expect(await readOrder(order.id)).toMatchObject({
    windowId: null,
    dueFrom: order.dueFrom,
    dueUntil: order.dueUntil,
    updatedAt: order.updatedAt,
  });
  const { delivery } = await getTimes(NOW);
  const tomorrow = delivery.days[1]?.windows.map(({ id, from, until }) => [
    id,
    from.toISOString(),
    until.toISOString(),
  ]);
  expect(tomorrow).toEqual([
    ['morning', '2026-12-29T05:00:00.000Z', '2026-12-29T08:00:00.000Z'],
    ['night', '2026-12-29T16:00:00.000Z', '2026-12-29T20:00:00.000Z'],
  ]);

  await save({ windows: [] });
  expect((await getTimes(NOW)).delivery.first).toBeNull();
  await save({ windows: [] });
});

test('hours ahead and closed days are in the next list of times', async () => {
  await save({ deliveryHoursAhead: '48', pickupHoursAhead: '0' });
  let times = await getTimes(NOW);
  expect(times.delivery.first).toMatchObject({ day: '2026-12-30', windowId: 'afternoon' });
  expect(times.pickup?.first).toMatchObject({ day: '2026-12-28', windowId: 'afternoon' });
  await db.storeSettings.update({ where: { id: 1 }, data: { closedDays: [new Date('2026-12-30')] } });
  times = await getTimes(NOW);
  expect(times.delivery.first).toMatchObject({ day: '2026-12-31', windowId: 'morning' });
});

test('paused, or the branch closed, while an order is on its way', async () => {
  const box = await givenItem(100);
  const [delivery, pickup] = [await orderInput([line(box)]), await orderInput([line(box)], { to: PICKUP })];
  const { branches } = await open();
  await save({ branches: branches.map((branch) => ({ ...branch, isActive: false })) });
  expect(await placeOrder(db, pickup, { now: NOW })).toMatchObject({ ok: false });
  expect((await getTimes(NOW)).pickup).toBeNull();
  await save({ acceptingOrders: false });
  expect(await placeOrder(db, delivery, { now: NOW })).toMatchObject({ error: { code: 'ORDERS_PAUSED' } });
  expect(await db.order.count()).toBe(0);
});

test('a branch that is closed still says where a pickup waits', async () => {
  const order = await givenOrder([line(await givenItem(100))], { to: PICKUP });
  const { branches } = await open();
  await save({ branches: branches.map((branch) => ({ ...branch, isActive: false })) });
  expect(await db.order.findUnique({ where: { id: order.id }, select: { branch: true } })).toMatchObject({
    branch: { id: 'quoz', addressEn: 'Street 12' },
  });
});

test('how many orders are due on a day, without those that are over', async () => {
  const box = await givenItem(100);
  const orders = [];
  for (const phone of ['+971501234561', '+971501234562', '+971501234563']) {
    orders.push(await givenOrder([line(box)], { contact: { name: 'Sara', email: `${phone}@example.com`, phone } }));
  }
  await db.order.update({ where: { id: orders[0]?.id }, data: { status: 'CANCELLED' } });
  expect((await getSettingsToEdit(NOW)).dueOn).toEqual({ '2026-12-29': 2 });
});
