import { afterAll, beforeEach, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import { PERIODS } from '@/lib/limits';
import { placedIn, readWhere, TABS, type Tab } from '@/lib/order-desk';
import { db } from '@/server/db';
import { listOrders } from '@/server/queries/order-desk';
import { getAttention, getFigures } from '@/server/queries/reports';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, SARA } from './shop';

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
  const statuses = [...Object.values(TABS), 'AWAITING_PAYMENT'] as OrderStatus[];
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

test('the late orders that need attention are those of the list', async () => {
  const all = ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'AWAITING_PAYMENT', 'DELIVERED', 'CANCELLED'] as const;
  let n = 0;
  for (const status of all)
    for (const minutes of [-1, 0, 1]) {
      const phone = `+97150${3_000_000 + ++n}`;
      const { id } = await givenOrder([line(box)], { contact: { ...SARA, email: `${n}@test.example`, phone } });
      const dueUntil = new Date(NOW.getTime() + minutes * 60_000);
      await db.order.update({
        where: { id },
        data: { status, dueUntil, dueFrom: new Date(dueUntil.getTime() - 3_600_000 - n) },
      });
    }
  const { orders, count } = await listOrders(readWhere({ date: 'late' }), NOW);
  const { late } = await getAttention(NOW);
  expect(late).toHaveLength(6);
  expect(count).toBe(6);
  expect(orders.map(({ number }) => number).toSorted()).toEqual(late.toSorted());
});
