import { afterAll, beforeEach, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import { atDubai, dubaiDay } from '@/lib/dates';
import { PERIODS } from '@/lib/limits';
import { placedIn, readWhere, TABS, type Tab } from '@/lib/order-desk';
import { isLate } from '@/lib/status';
import { db } from '@/server/db';
import { listOrders } from '@/server/queries/order-desk';
import { getAttention, getFigures } from '@/server/queries/reports';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, PICKUP, SARA } from './shop';

let box: { id: string };
beforeEach(async () => {
  await givenShop();
  box = await givenItem(100, { stock: 1000 });
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

/** How many orders stand behind an address. */
const behind = async (path: string) =>
  (await listOrders(readWhere(Object.fromEntries(new URL(path, 'http://shop').searchParams)), NOW)).count;

test('every number of the dashboard is as large as the list it leads to', async () => {
  const days = [
    '2026-09-29',
    '2026-09-30',
    '2026-11-28',
    '2026-11-29',
    '2026-12-21',
    '2026-12-22',
    '2026-12-27',
    '2026-12-28',
  ];
  const statuses: OrderStatus[] = Object.values(TABS);
  let n = 0;
  for (const day of days)
    for (const time of ['00:00', '13:59', ...(day === '2026-12-28' ? [] : ['23:59'])]) {
      const phone = `+97150${2_000_000 + ++n}`;
      const { id } = await givenOrder([line(box)], { contact: { ...SARA, email: `${n}@test.example`, phone } });
      const status = statuses[n % statuses.length];
      await db.order.update({ where: { id }, data: { placedAt: new Date(`${day}T${time}:00+04:00`), status } });
    }
  const seen: number[] = [];
  for (const period of PERIODS) {
    const figures = await getFigures(period, NOW);
    seen.push(figures.orders);
    expect(await behind(placedIn(period)), period).toBe(figures.orders);
    expect(await behind(placedIn(period, { sort: 'total' })), period).toBe(figures.orders);
    for (const tab of Object.keys(TABS) as Tab[])
      expect(await behind(placedIn(period, { tab })), `${period} ${tab}`).toBe(figures.inStatus(TABS[tab]));
  }
  expect(seen).toEqual([2, 8, 14, 20, 23]);
});

test('late is the same for the list, the dashboard and the red mark, and never a pickup that waits for its customer', async () => {
  const all = ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'AWAITING_PAYMENT', 'DELIVERED', 'CANCELLED'] as const;
  const midnight = +atDubai(dubaiDay(NOW), 0);
  const ends = { yesterday: midnight, today: midnight + 1, now: +NOW, 'in a moment': +NOW + 1 };
  const names = new Map<number, string>();
  let n = 0;
  for (const status of all)
    for (const branchId of [null, PICKUP.branchId])
      for (const [when, end] of Object.entries(ends)) {
        const contact = { ...SARA, email: `${++n}@test.example`, phone: `+97150${3_000_000 + n}` };
        const { id, number } = await givenOrder([line(box)], { contact });
        const due = { dueFrom: new Date(end - 3_600_000 - n), dueUntil: new Date(end) };
        const place = branchId && { branchId, emirate: null, area: null, addressLine: null, deliveryFeeFils: 0 };
        await db.order.update({ where: { id }, data: { status, ...due, ...place } });
        names.set(number, `${status} ${branchId ? 'pickup' : 'delivery'} ${when}`);
      }
  const wanted = ['NEW delivery', 'NEW pickup', 'PREPARING delivery', 'PREPARING pickup', 'OUT_FOR_DELIVERY delivery']
    .flatMap((one) => ['yesterday', 'today', 'now'].map((when) => `${one} ${when}`))
    .concat('OUT_FOR_DELIVERY pickup yesterday'); // somebody has forgotten to close it
  const { orders } = await listOrders(readWhere({}), NOW);
  const said = {
    list: (await listOrders(readWhere({ date: 'late' }), NOW)).orders.map(({ number }) => number),
    dashboard: (await getAttention(NOW)).late,
    mark: orders.filter((order) => isLate(order, NOW)).map(({ number }) => number),
  };
  expect(orders).toHaveLength(names.size);
  for (const [where, numbers] of Object.entries(said))
    expect(numbers.map((number) => names.get(number)).toSorted(), where).toEqual(wanted.toSorted());
});
