import { afterAll, beforeEach, expect, test } from 'vitest';
import { atDubai } from '@/lib/dates';
import { db } from '@/server/db';
import { editDetails } from '@/server/services/details';
import { changeStatus } from '@/server/services/status';
import { invite, removePeople } from './people';
import { closeShop, givenItem, givenOrder, givenShop, HOME, line, NOW, PICKUP, readOrder, SARA } from './shop';

// The team corrects an order: where it goes, who gets it and when

let by: { type: 'TEAM'; userId: string };
let box: { id: string };
beforeEach(async () => {
  await removePeople();
  await givenShop();
  box = await givenItem(100);
  by = { type: 'TEAM', userId: (await invite('mona@test.example', 'staff')).user.id };
});
afterAll(async () => {
  await closeShop();
  await removePeople();
  await db.$disconnect();
});

type Edit = Parameters<typeof editDetails>[1];
const edit = (order: { id: string; updatedAt: Date }, more: Partial<Edit> = {}) =>
  editDetails(db, { orderId: order.id, updatedAt: order.updatedAt, to: HOME, contact: SARA, by, now: NOW, ...more });
const refused = (code: string, more = {}) => ({ ok: false, error: { code, ...more } });
const TOMORROW = { day: '2026-12-29', windowId: 'morning' };

test('address, person and time are corrected, and the history says who did it and what it was', async () => {
  const order = await givenOrder([line(box)]);
  const to = { emirate: 'FUJAIRAH', area: 'Dibba', line: 'Beach Road 4', note: 'Ring twice' } as const; // we do not deliver there
  const contact = { ...SARA, recipient: { name: 'Layla', phone: '+971507654321' } };
  expect(await edit(order, { to, contact, when: TOMORROW })).toEqual({ ok: true, data: { timeChanged: true } });
  const after = await readOrder(order.id);
  expect(after).toMatchObject({
    emirate: 'FUJAIRAH',
    area: 'Dibba',
    addressLine: 'Beach Road 4',
    driverNote: 'Ring twice',
    recipientName: 'Layla',
    recipientPhone: '+971507654321',
    dueFrom: atDubai('2026-12-29', 600),
    windowId: 'morning',
    timeChangedAt: NOW,
    totalFils: order.totalFils,
  });
  const what = 'address driverNote receiver time'; // never what stood there before
  expect(after.events.at(-1)).toMatchObject({ type: 'EDIT', by: 'TEAM', actorId: by.userId, message: what });
  // And without a recipient again
  expect(await edit(after)).toEqual({ ok: true, data: { timeChanged: false } });
  expect(await readOrder(order.id)).toMatchObject({ recipientName: null, recipientPhone: null, driverNote: null });
});

test('only the phone, or the same time once more, is no news for the customer', async () => {
  const order = await givenOrder([line(box)]);
  const contact = { ...SARA, phone: '+971507654321' };
  const when = { day: '2026-12-29', windowId: 'afternoon' };
  expect(await edit(order, { contact, when })).toEqual({ ok: true, data: { timeChanged: false } });
  const { contactPhone, timeChangedAt, customerId, events } = await readOrder(order.id);
  expect({ contactPhone, timeChangedAt }).toEqual({ contactPhone: contact.phone, timeChangedAt: null });
  expect(events.at(-1)).toMatchObject({ type: 'EDIT', message: 'phone' });
  // The customer stays as they are: a number for one order says nothing about the person
  expect(await db.customer.findUnique({ where: { id: customerId } })).toMatchObject({ phone: SARA.phone });
});

test('"Save" without having changed anything leaves no trace', async () => {
  const order = await givenOrder([line(box)]);
  expect(await edit(order)).toEqual({ ok: true, data: { timeChanged: false } });
  const { events, updatedAt } = await readOrder(order.id);
  expect(events.map(({ type }) => type)).toEqual(['STATUS']);
  expect(updatedAt).toEqual(order.updatedAt);
});

test('the team may choose today, a closed day and a full time, but nothing that is over', async () => {
  await givenShop({ closedDays: [new Date('2026-12-30T00:00:00Z')] });
  box = await givenItem(100);
  await db.timeWindow.update({ where: { id: 'morning' }, data: { maxOrders: 0 } });
  let order = await givenOrder([line(box)]);
  for (const when of [
    { day: '2026-12-28', windowId: 'afternoon' },
    { day: '2026-12-30', windowId: 'afternoon' },
    TOMORROW,
  ]) {
    expect(await edit(order, { when })).toEqual({ ok: true, data: { timeChanged: true } });
    order = await readOrder(order.id);
  }
  // This morning is over, the other day too, and there is no such time
  for (const when of [
    { day: '2026-12-28', windowId: 'morning' },
    { day: '2026-12-27', windowId: 'morning' },
    { day: '2026-12-29', windowId: 'night' },
  ]) {
    expect(await edit(order, { when })).toEqual(refused('SLOT_UNAVAILABLE'));
  }
  expect(await readOrder(order.id)).toEqual(order);
});

test('a pickup may change its branch, but never becomes a delivery, nor the other way round', async () => {
  const texts = { nameEn: 'Marina', nameAr: 'المارينا', addressEn: 'Walk 1', addressAr: 'الممشى 1' };
  await db.branch.create({ data: { id: 'marina', position: 1, ...texts } });
  const pickup = await givenOrder([line(box)], { to: PICKUP });
  expect(await edit(pickup)).toEqual(refused('VALIDATION', { field: 'to' }));
  expect(await edit(pickup, { to: { branchId: 'nowhere' } })).toEqual(refused('VALIDATION', { field: 'to.branchId' }));
  expect(await edit(pickup, { to: { branchId: 'marina' } })).toMatchObject({ ok: true });
  expect(await readOrder(pickup.id)).toMatchObject({ branchId: 'marina', emirate: null, addressLine: null });
  const delivery = await givenOrder([line(box)]);
  expect(await edit(delivery, { to: PICKUP })).toEqual(refused('VALIDATION', { field: 'to' }));
});

test('somebody was faster: nothing is overwritten, and a finished order stays as it was', async () => {
  const order = await givenOrder([line(box)]);
  expect(await edit(order, { contact: { ...SARA, name: 'Sara Ali' } })).toMatchObject({ ok: true });
  expect(await edit(order, { contact: { ...SARA, name: 'Sara Omar' } })).toMatchObject(refused('CHANGED_MEANWHILE'));
  const now = await readOrder(order.id);
  expect(now.contactName).toBe('Sara Ali');

  await changeStatus(db, { orderId: order.id, expected: 'NEW', to: 'CANCELLED', by, now: NOW });
  const answer = await edit(await readOrder(order.id));
  expect(answer).toMatchObject(refused('STATUS_CHANGED', { details: { by: 'TEAM' } }));
  expect(await edit({ id: 'nobody-knows', updatedAt: NOW })).toEqual(refused('NOT_FOUND'));
});
