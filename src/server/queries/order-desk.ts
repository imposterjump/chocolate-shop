import 'server-only';
import { cache } from 'react';
import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/generated/prisma/enums';
import { addDays, atDubai, dubaiDay } from '@/lib/dates';
import { PAGE_SIZE } from '@/lib/limits';
import { TABS, type Where } from '@/lib/order-desk';
import { isOver, whereOver } from '@/lib/status';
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
export type OrderRow = Prisma.OrderGetPayload<{ select: typeof row }>;

const nextDue = [{ dueFrom: 'asc' }, { id: 'asc' }] satisfies Prisma.OrderOrderByWithRelationInput[];
const newest = [{ placedAt: 'desc' }, { id: 'desc' }] satisfies Prisma.OrderOrderByWithRelationInput[];

/**
 * One page of the orders. All of them: first what is still to do, the next due on top, then what is over, the newest on
 * top. They are two questions, and a page can hold the end of one and the beginning of the other.
 */
export async function listOrders({ tab, page, q }: Where) {
  const counts = await countOrders();
  const sum = (counted: (status: OrderStatus) => boolean) =>
    counts.reduce((all, { status, _count }) => all + (counted(status) ? _count : 0), 0);
  const skip = (page - 1) * PAGE_SIZE;
  const find = (where: Prisma.OrderWhereInput, orderBy: typeof nextDue | typeof newest, skip: number, take: number) =>
    take > 0 ? db.order.findMany({ where, orderBy, skip, take, select: row }) : [];

  if (q) return { orders: await find(matching(q), newest, 0, PAGE_SIZE), pages: 1 };
  const status = tab && TABS[tab];
  if (status) {
    const orders = await find({ status }, isOver(status) ? newest : nextDue, skip, PAGE_SIZE);
    return { orders, pages: pagesOf(sum((one) => one === status)) };
  }
  const open = sum((one) => !isOver(one));
  const first = await find({ status: whereOver(false) }, nextDue, skip, open > skip ? PAGE_SIZE : 0);
  const rest = await find({ status: whereOver(true) }, newest, Math.max(0, skip - open), PAGE_SIZE - first.length);
  return { orders: [...first, ...rest], pages: pagesOf(sum(() => true)) };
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

const TO_MAKE = { in: ['NEW', 'PREPARING'] } satisfies Prisma.OrderWhereInput['status'];

/** The days on which something has to be made, also those that are over and were forgotten. */
export async function getDaysToMake() {
  const moments = await db.order.groupBy({ by: ['dueFrom'], where: { status: TO_MAKE }, orderBy: { dueFrom: 'asc' } });
  return [...new Set(moments.map(({ dueFrom }) => dubaiDay(dueFrom)))];
}

/** What has to be made on a day, the next due first. */
export const getToMake = (day: string) =>
  db.order.findMany({
    where: { status: TO_MAKE, dueFrom: { gte: atDubai(day, 0), lt: atDubai(addDays(day, 1), 0) } },
    orderBy: nextDue,
    select: { number: true, items: { orderBy: { id: 'asc' }, include: { extras: { orderBy: { id: 'asc' } } } } },
  });
