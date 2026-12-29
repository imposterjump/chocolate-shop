import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { atDubai, dayToDb } from '@/lib/dates';
import { db } from '@/server/db';
import { getTimes } from '@/server/queries/times';
import { haveSettings } from './settings';

const NOW = new Date('2026-12-28T10:00:00Z'); // 2 pm in Dubai
const AT = { morning: 600, afternoon: 960 };
let customerId: string;
let number = 0;

const BRANCH = {
  id: 'quoz',
  nameEn: 'Al Quoz',
  nameAr: 'القوز',
  addressEn: 'Street 12',
  addressAr: 'شارع 12',
  position: 0,
};
const cleanUp = async () => {
  await db.order.deleteMany();
  await db.branch.deleteMany();
  await db.timeWindow.deleteMany();
};
const close = (closedDays: Date[]) => db.storeSettings.update({ where: { id: 1 }, data: { closedDays } });

beforeAll(async () => {
  await haveSettings();
  const person = { name: 'Sara', email: 'sara@example.com' };
  customerId = (await db.customer.upsert({ where: { email: person.email }, create: person, update: {} })).id;
});
beforeEach(async () => {
  await cleanUp();
  await close([]);
  await db.timeWindow.createMany({
    data: [
      { id: 'afternoon', startMinute: AT.afternoon, endMinute: 1140, maxOrders: 2 },
      { id: 'morning', startMinute: AT.morning, endMinute: 780 },
    ],
  });
});
afterAll(async () => {
  await cleanUp();
  await close([]);
  await db.customer.delete({ where: { id: customerId } });
  await db.$disconnect();
});

const book = (more: { minute?: number; branchId?: string; status?: 'NEW' | 'CANCELLED' | 'AWAITING_PAYMENT' } = {}) =>
  db.order.create({
    data: {
      token: `token ${++number}`,
      idempotencyKey: `key ${number}`,
      customerId,
      status: more.status ?? 'NEW',
      locale: 'en',
      contactName: 'Sara',
      contactEmail: 'sara@example.com',
      contactPhone: '+971501234567',
      ...(more.branchId ? { branchId: more.branchId } : { emirate: 'DUBAI', area: 'Marina', addressLine: 'Street 1' }),
      dueFrom: atDubai('2026-12-29', more.minute ?? AT.afternoon),
      dueUntil: atDubai('2026-12-29', 1140),
      windowId: 'afternoon',
      subtotalFils: 16500,
      deliveryFeeFils: 0,
      totalFils: 16500,
      vatRateBps: 500,
      vatFils: 786,
      paymentMethod: 'CASH',
    },
  });

test('at 2 pm the earliest is tomorrow afternoon, and without a branch there is no pickup', async () => {
  const { delivery, pickup } = await getTimes(NOW);
  expect(delivery.first).toMatchObject({ day: '2026-12-29', windowId: 'afternoon' });
  expect(delivery.days).toHaveLength(31);
  expect(pickup).toBeNull();
});

test('a time is full when its deliveries are, no matter how they pay. Pickups and cancelled orders take no place', async () => {
  await book();
  await db.branch.create({ data: BRANCH });
  await book({ branchId: BRANCH.id });
  await book({ status: 'CANCELLED' });
  expect((await getTimes(NOW)).delivery.first?.windowId).toBe('afternoon');
  await book({ status: 'AWAITING_PAYMENT' });
  expect((await getTimes(NOW)).delivery.first).toMatchObject({ day: '2026-12-30', windowId: 'morning' });
});

test('the owner has moved a time: orders of before and after count together', async () => {
  await book({ minute: 900 });
  await book();
  expect((await getTimes(NOW)).delivery.first?.day).toBe('2026-12-30');
});

test('a pickup is never full, not even when nobody can deliver, and a closed day is closed for both', async () => {
  await db.branch.create({ data: BRANCH });
  await db.timeWindow.updateMany({ data: { maxOrders: 0 } });
  const times = await getTimes(NOW);
  expect(times.delivery.first).toBeNull();
  expect(times.pickup?.first).toMatchObject({ day: '2026-12-29', windowId: 'afternoon' });
  await db.timeWindow.updateMany({ data: { maxOrders: null } });
  await close([dayToDb('2026-12-29')]);
  const { delivery, pickup } = await getTimes(NOW);
  expect(delivery.first?.day).toBe('2026-12-30');
  expect(pickup?.first?.day).toBe('2026-12-30');
});

test('pickup is offered as long as one branch is active', async () => {
  await db.branch.createMany({ data: [BRANCH, { ...BRANCH, id: 'majaz', isActive: false, position: 1 }] });
  expect((await getTimes(NOW)).pickup?.first).toBeTruthy();
  await db.branch.updateMany({ data: { isActive: false } });
  expect((await getTimes(NOW)).pickup).toBeNull();
});
