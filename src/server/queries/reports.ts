import 'server-only';
import type { OrderStatus } from '@/generated/prisma/enums';
import { addDays, dubaiDay, startOfDays } from '@/lib/dates';
import type { PERIODS } from '@/lib/limits';
import { db } from '../db';
import { toSendAgain } from '../rules/messages';
import { countClients } from './clients';
import { listRefunds } from './payments';
import { inOrder } from './shop';

// The figures for the owner. An order belongs to the day in Dubai on which it was placed, and it is a sale unless it is
// cancelled or waits for its payment. A period is so many days, today included

type Period = (typeof PERIODS)[number];

type Placed = { day: string; status: OrderStatus; fils: number; orders: number };
const sumOf = (rows: { fils: number; orders: number }[]) => ({
  fils: rows.reduce((sum, { fils }) => sum + fils, 0),
  orders: rows.reduce((sum, { orders }) => sum + orders, 0),
});

/**
 * The numbers on top, every day for the chart, also those without an order, and how far the orders are. All of them from
 * one question, so that they never disagree. The database holds UTC, Dubai is four hours ahead.
 */
export async function getFigures(period: Period, now: Date) {
  const since = startOfDays(period, now);
  const [placed, clients] = await Promise.all([
    db.$queryRaw<Placed[]>`
      SELECT ("placedAt" + interval '4 hours')::date::text AS day, status::text,
        sum("totalFils")::float8 AS fils, count(*)::int AS orders
      FROM "Order" WHERE "placedAt" >= ${since} GROUP BY 1, status`,
    countClients(now, period),
  ]);
  const sales = placed.filter(({ status }) => status !== 'CANCELLED' && status !== 'AWAITING_PAYMENT');
  const days = Array.from({ length: period }, (_, n) => {
    const day = addDays(dubaiDay(since), n);
    return { day, ...sumOf(sales.filter((one) => one.day === day)) };
  });
  const { fils, orders } = sumOf(days);
  return {
    days,
    today: sumOf(days.slice(-1)),
    fils,
    orders,
    averageFils: orders && Math.round(fils / orders / 25) * 25,
    clients: clients.all,
    newClients: clients.fresh,
    inStatus: (status: OrderStatus) => sumOf(placed.filter((one) => one.status === status)).orders,
  };
}

type Sold = { id: string; nameEn: string; nameAr: string; sold: number; orders: number; fils: number };

/**
 * Every chocolate, also one that nobody has ordered, and a removed one as long as it was sold in this time. The sales are
 * boxes and extras, before the discount of the order and without the delivery.
 */
export const getMostOrdered = (period: Period, now: Date) => db.$queryRaw<Sold[]>`
  SELECT p.id, p."nameEn", p."nameAr", coalesce(sum(i.quantity), 0)::int AS sold,
    count(DISTINCT i."orderId")::int AS orders, coalesce(sum(i."lineTotalFils"), 0)::float8 AS fils
  FROM "Product" p
  LEFT JOIN ("OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      AND o."placedAt" >= ${startOfDays(period, now)} AND o.status NOT IN ('CANCELLED', 'AWAITING_PAYMENT'))
    ON i."productId" = p.id
  GROUP BY p.id
  HAVING p."archivedAt" IS NULL OR count(i.id) > 0
  ORDER BY sold DESC, p."createdAt"`;

const MAIL_DAYS = 14;

/**
 * What somebody should look after (FR-ADB-02): chocolates that run out, the sold-out ones first, orders with an email that
 * has failed and still matters, and money to give back. Whoever has their box needs no email about it any more.
 */
export async function getAttention(now: Date) {
  const notSent = { type: 'NOTIFICATION', failed: true, createdAt: { gte: startOfDays(MAIL_DAYS, now) } } as const;
  const [stock, orders, refunds] = await Promise.all([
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
  return { stock, mails, refunds };
}
