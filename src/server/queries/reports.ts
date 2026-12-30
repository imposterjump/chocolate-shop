import 'server-only';
import { cache } from 'react';
import type { OrderStatus } from '@/generated/prisma/enums';
import type { Unit } from '@/lib/chart';
import { addDays, daysSince, dubaiDay, dubaiMinute, startOfDays } from '@/lib/dates';
import type { PERIODS } from '@/lib/limits';
import { whereLate } from '@/lib/status';
import { db } from '../db';
import { toSendAgain } from '../rules/messages';
import { NOWHERE } from '../services/customers';
import { listRefunds } from './payments';
import { cover, inOrder, isSale, onlySales } from './shop';

// The figures for the owner. An order belongs to the day in Dubai on which it was placed, and it is a sale unless it is
// cancelled or waits for its payment. A period is so many days, today included

export type Period = (typeof PERIODS)[number];

/**
 * Its days and when it began. "All" begins with the first order. A period is compared with as many days before it, if there
 * were orders that early: a shop that opened last week has not sold ten times as much as in the week before.
 */
const lengthOf = cache(async (period: Period, now: Date) => {
  const first = await db.order.findFirst({ orderBy: { placedAt: 'asc' }, select: { placedAt: true } });
  const all = first ? daysSince(first.placedAt, now) : 1;
  const days = period === 'all' ? all : period === 'today' ? 1 : Number(period);
  return { days, since: startOfDays(days, now), isCompared: 2 * days <= all };
});

/** How an hour, a day and a month are written, by the database and here. */
const WRITTEN = { hour: 'HH24', day: 'YYYY-MM-DD', month: 'YYYY-MM' } as const satisfies Record<Unit, string>;

/** Every hour of today until now, every day, or every month, also those without an order. */
function timesOf(unit: Unit, days: number, now: Date) {
  if (unit === 'hour')
    return Array.from({ length: Math.floor(dubaiMinute(now) / 60) + 1 }, (_, hour) => String(hour).padStart(2, '0'));
  const all = Array.from({ length: days }, (_, n) => addDays(dubaiDay(now), n + 1 - days));
  return [...new Set(all.map((day) => day.slice(0, WRITTEN[unit].length)))];
}

type Placed = { at: string | null; status: OrderStatus; fils: number; orders: number };
const filsOf = (rows: { fils: number }[]) => rows.reduce((sum, { fils }) => sum + fils, 0);
const ordersOf = (rows: { orders: number }[]) => rows.reduce((sum, { orders }) => sum + orders, 0);

/**
 * What came in, when, how far the orders are, and what came in before: in the days before until the same time of the day,
 * because today is not over yet. All of it from one question, so that the numbers never disagree. One day is shown by its
 * hours, up to 90 days by day, more by month. The database holds UTC, Dubai is four hours ahead.
 */
export async function getFigures(period: Period, now: Date) {
  const { days, since, isCompared } = await lengthOf(period, now);
  const unit: Unit = days === 1 ? 'hour' : days <= 90 ? 'day' : 'month';
  const until = new Date(now.getTime() - days * 24 * 60 * 60_000);
  const [placed, clients] = await Promise.all([
    db.$queryRaw<Placed[]>`
      SELECT CASE WHEN "placedAt" >= ${since} THEN to_char("placedAt" + interval '4 hours', ${WRITTEN[unit]})
          WHEN "placedAt" < ${until} THEN 'before' END AS at,
        status::text, sum("totalFils")::float8 AS fils, count(*)::int AS orders
      FROM "Order" WHERE "placedAt" >= ${isCompared ? startOfDays(2 * days, now) : since} GROUP BY 1, status`,
    countActive(period === 'all' ? new Date(0) : since),
  ]);
  const sales = placed.filter(isSale);
  const sold = timesOf(unit, days, now).map((at) => ({ at, fils: filsOf(sales.filter((one) => one.at === at)) }));
  const during = placed.filter(({ at }) => at !== null && at !== 'before');
  const fils = filsOf(sold);
  const count = ordersOf(during.filter(isSale));
  return {
    unit,
    sold,
    fils,
    before: filsOf(sales.filter(({ at }) => at === 'before')),
    averageFils: count && Math.round(fils / count / 100) * 100, // in whole dirhams
    /** All of them, as many as the list of orders shows for the same days */
    orders: ordersOf(during),
    inStatus: (status: OrderStatus) => ordersOf(during.filter((one) => one.status === status)),
    ...clients,
  };
}

/** Who ordered in this time or came for the first time. Since the beginning: everybody in the list of clients. */
async function countActive(since: Date) {
  const [count] = await db.$queryRaw<{ clients: number; newClients: number }[]>`
    SELECT count(*)::int AS clients, count(*) FILTER (WHERE c."createdAt" >= ${since})::int AS "newClients"
    FROM "Customer" c
    WHERE c.email NOT LIKE ${`%${NOWHERE}`} AND (c."createdAt" >= ${since} OR c.id IN (
      SELECT o."customerId" FROM "Order" o WHERE o."placedAt" >= ${since} AND ${onlySales}))`;
  return count ?? { clients: 0, newClients: 0 };
}

/**
 * Every chocolate with what is left of it, also one that nobody has ordered, and a removed one as long as it was sold in
 * this time. The sales are boxes and extras, before the discount of the order and without the delivery.
 */
export async function getSold(period: Period, now: Date) {
  const { since } = await lengthOf(period, now);
  const [products, sums] = await Promise.all([
    db.product.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        nameEn: true,
        nameAr: true,
        stock: true,
        lowStockAt: true,
        archivedAt: true,
        images: cover,
      },
    }),
    // First what each order has of each chocolate: with count(DISTINCT) it would take twice as long
    db.$queryRaw<{ id: string; sold: number; orders: number; fils: number }[]>`
      SELECT id, sum(sold)::int AS sold, count(*)::int AS orders, sum(fils)::float8 AS fils FROM (
        SELECT i."productId" AS id, sum(i.quantity) AS sold, sum(i."lineTotalFils") AS fils
        FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
        WHERE o."placedAt" >= ${since} AND ${onlySales} GROUP BY 1, o.id
      ) of_order GROUP BY 1`,
  ]);
  return products
    .map((product) => ({ sold: 0, orders: 0, fils: 0, ...sums.find(({ id }) => id === product.id), ...product }))
    .filter(({ archivedAt, sold }) => !archivedAt || sold > 0)
    .toSorted((one, other) => other.sold - one.sold);
}

const MAIL_DAYS = 14;

/**
 * What somebody should look after (FR-ADB-02): orders that are late, chocolates that run out, the sold-out ones first, orders
 * with an email that has failed and still matters, and money to give back. Whoever has their box needs no email about it any
 * more.
 */
export async function getAttention(now: Date) {
  const notSent = { type: 'NOTIFICATION', failed: true, createdAt: { gte: startOfDays(MAIL_DAYS, now) } } as const;
  const [late, stock, orders, refunds] = await Promise.all([
    db.order.findMany({
      where: whereLate(now),
      orderBy: { dueFrom: 'asc' },
      select: { number: true },
    }),
    db.product.findMany({
      where: { isVisible: true, archivedAt: null, stock: { lte: db.product.fields.lowStockAt } },
      orderBy: [{ stock: 'asc' }, ...inOrder],
      select: { id: true, nameEn: true, nameAr: true, stock: true },
    }),
    db.order.findMany({
      where: { status: { not: 'DELIVERED' }, events: { some: notSent } },
      orderBy: { placedAt: 'desc' },
      select: {
        number: true,
        status: true,
        branchId: true,
        events: { where: { type: 'NOTIFICATION' }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      },
    }),
    listRefunds(),
  ]);
  const mails = orders.filter((order) => toSendAgain(order).some(({ failed }) => failed)).map(({ number }) => number);
  return { late: late.map(({ number }) => number), stock, mails, refunds };
}
