import 'server-only';
import { cache } from 'react';
import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/generated/prisma/enums';
import { addDays, atDubai, dubaiDay } from '@/lib/dates';
import { PAGE_SIZE } from '@/lib/limits';
import { TABS, type Where } from '@/lib/order-desk';
import { db } from '../db';
import { readSearch } from '../rules/search';
import { everything } from './whole-order';

const row = {
  id: true,
  number: true,
  status: true,
  dueFrom: true,
  dueUntil: true,
  emirate: true,
  contactName: true,
  totalFils: true,
  branchId: true,
  branch: { select: { nameEn: true, nameAr: true } },
  items: { orderBy: { id: 'asc' }, select: { id: true, quantity: true, nameEn: true, nameAr: true } },
} satisfies Prisma.OrderSelect;
type OrderRow = Prisma.OrderGetPayload<{ select: typeof row }>;

const nextDue = [{ dueFrom: 'asc' }, { id: 'asc' }] satisfies Prisma.OrderOrderByWithRelationInput[];
const newest = [{ placedAt: 'desc' }, { id: 'desc' }] satisfies Prisma.OrderOrderByWithRelationInput[];

const TO_MAKE: OrderStatus[] = ['NEW', 'PREPARING'];
/** What has to be made, what the team waits for, what is over */
const GROUPS: { status: OrderStatus[]; orderBy: typeof nextDue | typeof newest }[] = [
  { status: TO_MAKE, orderBy: nextDue },
  { status: ['AWAITING_PAYMENT', 'OUT_FOR_DELIVERY'], orderBy: nextDue },
  { status: ['DELIVERED', 'CANCELLED'], orderBy: newest },
];

/**
 * One page of the orders, of all, of one client, or of those a search has found. First what has to be made, the next due on
 * top, at the end what is over, the newest on top. Each group is a question of its own, and a page can hold the end of one
 * and the beginning of the next.
 */
export async function listOrders({ tab, page, q, client }: Where) {
  const which = { ...(client && { customerId: client }), ...(q && matching(q)) };
  const isAll = !client && !q;
  const counts = await (isAll ? countOrders() : db.order.groupBy({ by: ['status'], where: which, _count: true }));
  const groups = GROUPS.map(({ status, orderBy }) => ({
    status: status.filter((one) => !tab || TABS[tab] === one),
    orderBy,
  })).filter(({ status }) => status.length > 0);
  const orders: OrderRow[] = [];
  let all = 0;
  let skip = (page - 1) * PAGE_SIZE;
  for (const { status, orderBy } of groups) {
    const size = counts.reduce((sum, one) => sum + (status.includes(one.status) ? one._count : 0), 0);
    const take = PAGE_SIZE - orders.length;
    if (skip < size && take > 0) {
      const where = { ...which, status: { in: status } };
      orders.push(...(await db.order.findMany({ where, orderBy, skip, take, select: row })));
    }
    skip = Math.max(0, skip - size);
    all += size;
  }
  return { orders, count: all, pages: pagesOf(all) };
}
export const pagesOf = (count: number) => Math.max(1, Math.ceil(count / PAGE_SIZE));

/** How many orders there are in each status. Asked once per page: the tabs, the sidebar and the pages below need it. */
export const countOrders = cache(() => db.order.groupBy({ by: ['status'], _count: true }));

/** A number, a phone, a name or an email. */
function matching(q: string): Prisma.OrderWhereInput {
  const read = readSearch(q);
  if ('words' in read) {
    const contains = { contains: read.words, mode: 'insensitive' as const };
    return { OR: [{ contactName: contains }, { contactEmail: contains }, { recipientName: contains }] };
  }
  const { digits, phone } = read;
  const isNumber = digits.length <= 6;
  return {
    OR: [
      ...(isNumber ? [{ number: Number(digits) }] : []),
      ...[digits, phone].flatMap((part) => [
        { contactPhone: { contains: part } },
        { recipientPhone: { contains: part } },
      ]),
    ],
  };
}

/**
 * The numbers of all orders that nobody has begun yet, so that an open page notices another one. All of them: if only the
 * newest were asked for, an old one would move up as soon as somebody begins a newer one, and look like it had just come.
 */
export async function getNewNumbers() {
  const orders = await db.order.findMany({ where: { status: 'NEW' }, orderBy: newest, select: { number: true } });
  return orders.map(({ number }) => number);
}

/** One order with everything the team may know, the notes for itself included. */
export const getOrderForTeam = cache((number: number) =>
  db.order.findUnique({
    where: { number },
    include: {
      ...everything,
      items: {
        orderBy: { id: 'asc' },
        // A card without words is on purpose, and the kitchen has to know it
        include: { extras: { orderBy: { id: 'asc' }, include: { extra: { select: { promptEn: true } } } } },
      },
      events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { actor: { select: { name: true } } } },
    },
  }),
);
export type TeamOrder = NonNullable<Awaited<ReturnType<typeof getOrderForTeam>>>;

/** The days on which something has to be made, also those that are over and were forgotten. */
export async function getDaysToMake() {
  const moments = await db.order.groupBy({
    by: ['dueFrom'],
    where: { status: { in: TO_MAKE } },
    orderBy: { dueFrom: 'asc' },
  });
  return [...new Set(moments.map(({ dueFrom }) => dubaiDay(dueFrom)))];
}

/** What has to be made on a day, the next due first. */
export const getToMake = (day: string) =>
  db.order.findMany({
    where: { status: { in: TO_MAKE }, dueFrom: { gte: atDubai(day, 0), lt: atDubai(addDays(day, 1), 0) } },
    orderBy: nextDue,
    select: { number: true, items: { orderBy: { id: 'asc' }, include: { extras: { orderBy: { id: 'asc' } } } } },
  });
