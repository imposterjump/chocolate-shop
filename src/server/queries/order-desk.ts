import 'server-only';
import { cache } from 'react';
import type { Prisma } from '@/generated/prisma/client';
import { Emirate, type OrderStatus } from '@/generated/prisma/enums';
import { addDays, atDubai, dubaiDay } from '@/lib/dates';
import { PAGE_SIZE } from '@/lib/limits';
import { type By, COLUMNS, DATES, isPart, type Sort, TABS, usualSort, type Where } from '@/lib/order-desk';
import { whereLate } from '@/lib/status';
import { db } from '../db';
import { readSearch } from '../rules/search';
import { everything, getPhotosOf } from './whole-order';

const row = {
  id: true,
  number: true,
  status: true,
  dueFrom: true,
  dueUntil: true,
  placedAt: true,
  deliveredAt: true,
  cancelledAt: true,
  emirate: true,
  contactName: true,
  totalFils: true,
  branchId: true,
  branch: { select: { nameEn: true, nameAr: true } },
  items: { orderBy: { id: 'asc' }, select: { id: true, quantity: true, nameEn: true, nameAr: true, imageKey: true } },
} satisfies Prisma.OrderSelect;
export type OrderRow = Prisma.OrderGetPayload<{ select: typeof row }>;

const nextDue = [{ dueFrom: 'asc' }, { id: 'asc' }] satisfies Prisma.OrderOrderByWithRelationInput[];
const newest = [{ placedAt: 'desc' }, { id: 'desc' }] satisfies Prisma.OrderOrderByWithRelationInput[];

const TO_MAKE: OrderStatus[] = ['NEW', 'PREPARING'];
type Group = { status: OrderStatus[]; orderBy: Prisma.OrderOrderByWithRelationInput[] };
/** What has to be made, what the team waits for, what is over */
const GROUPS: Group[] = [
  { status: TO_MAKE, orderBy: nextDue },
  { status: ['AWAITING_PAYMENT', 'OUT_FOR_DELIVERY'], orderBy: nextDue },
  { status: ['DELIVERED', 'CANCELLED'], orderBy: newest },
];

/** Sorted, all of them are one line. What has not arrived yet stands below what has, whichever way round. */
function sorted(sort: Sort): Group[] {
  if (sort === 'next') return GROUPS;
  const all = GROUPS.flatMap(({ status }) => status);
  const way = sort.startsWith('-') ? 'asc' : 'desc';
  const orderBy: Group['orderBy'] = [{ [COLUMNS[sort.replace('-', '') as By]]: way }, { id: way }];
  if (!sort.endsWith('delivered')) return [{ status: all, orderBy }];
  const others = all.filter((status) => status !== 'DELIVERED');
  return [
    { status: ['DELIVERED'], orderBy },
    { status: others, orderBy: newest },
  ];
}

/**
 * One page of the orders, or of a part of them. First what has to be made, the next due on top, at the end what is over, the
 * newest on top, unless somebody sorts them. Each group is a question of its own, and a page can hold the end of one and the
 * beginning of the next.
 */
export async function listOrders(where: Where, now: Date) {
  const { tab } = where;
  const which = partOf(where, now);
  const counts = await (isPart(where)
    ? db.order.groupBy({ by: ['status'], where: which, _count: true })
    : countOrders());
  const groups = sorted(where.sort ?? usualSort(where)).map((group) => {
    const status = group.status.filter((one) => !tab || TABS[tab] === one);
    const size = counts.reduce((sum, one) => sum + (status.includes(one.status) ? one._count : 0), 0);
    return { ...group, status, size };
  });
  const count = groups.reduce((sum, { size }) => sum + size, 0);
  const page = pageOf(where.page, count);
  const orders: OrderRow[] = [];
  let skip = (page - 1) * PAGE_SIZE;
  for (const { status, orderBy, size } of groups) {
    const take = PAGE_SIZE - orders.length;
    if (skip < size && take > 0) {
      const those = { AND: [which, { status: { in: status } }] };
      orders.push(...(await db.order.findMany({ where: those, orderBy, skip, take, select: row })));
    }
    skip = Math.max(0, skip - size);
  }
  const photos = await getPhotosOf({ items: orders.flatMap(({ items }) => items) });
  return { orders, photos, count, page, pages: pagesOf(count) };
}
export const pagesOf = (count: number) => Math.max(1, Math.ceil(count / PAGE_SIZE));
/** The page that was asked for, or the last one, if the list has become shorter meanwhile. */
export const pageOf = (page: number, count: number) => Math.min(page, pagesOf(count));

/** How many orders there are in each status. Asked once per page: the tabs, the sidebar and the pages below need it. */
export const countOrders = cache(() => db.order.groupBy({ by: ['status'], _count: true }));

/** The branches an order can go to, also those that take no new ones any more. */
export const getAllBranches = () =>
  db.branch.findMany({ orderBy: { position: 'asc' }, select: { id: true, nameEn: true, nameAr: true } });

/** Of one client, found by a search, due or placed on some days, going to a place. */
function partOf({ q, client, date, place }: Where, now: Date): Prisma.OrderWhereInput {
  const day = (n: number) => atDubai(addDays(dubaiDay(now), n), 0);
  const [moment, first, days] = (date && DATES[date]) || [];
  return {
    ...(client && { customerId: client }),
    ...(q && matching(q)),
    ...(moment && { [moment]: { gte: day(first), lt: day(first + days) } }),
    ...(date === 'late' && whereLate(now)),
    ...(place && (Object.hasOwn(Emirate, place) ? { emirate: place as Emirate } : { branchId: place })),
  };
}

/** Every word somewhere in who gets it, where it goes, its number or a phone. */
function matching(q: string): Prisma.OrderWhereInput {
  const words = ['contactName', 'contactEmail', 'recipientName', 'area', 'addressLine'] as const;
  const phones = ['contactPhone', 'recipientPhone'] as const;
  return {
    AND: readSearch(q).map(({ text, digits, phone }) => ({
      OR: [
        ...(/^\d{1,6}$/.test(digits) ? [{ number: Number(digits) }] : []),
        ...words.map((name) => ({ [name]: { contains: text, mode: 'insensitive' as const } })),
        ...phones.flatMap((name) => [{ [name]: { contains: digits } }, { [name]: { contains: phone } }]),
      ],
    })),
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
