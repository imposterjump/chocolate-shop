import 'server-only';
import { cache } from 'react';
import { Prisma } from '@/generated/prisma/client';
import { startOfDays } from '@/lib/dates';
import { PAGE_SIZE } from '@/lib/limits';
import { db } from '../db';
import { readSearch } from '../rules/search';
import { usesOf } from '../services/codes';
import { isThere, NOWHERE } from '../services/customers';
import { pageOf, pagesOf } from './order-desk';
import { onlySales } from './shop';
import { NEWEST_FIRST } from './whole-order';

type Client = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: Date;
  orders: number;
  spentFils: number;
  lastOrder: Date | null;
};

/** How many there are, and how many of them came in the last so many days (FR-ACL-01, FR-ADB-01). */
export async function countClients(now: Date, days: number) {
  const [all, fresh] = await Promise.all([
    db.customer.count({ where: isThere }),
    db.customer.count({ where: { ...isThere, createdAt: { gte: startOfDays(days, now) } } }),
  ]);
  return { all, fresh };
}

const THERE = Prisma.sql`c.email NOT LIKE ${`%${NOWHERE}`}`;
/**
 * Everybody with what their orders come to. Only orders that count are counted: a cancelled one, or one that nobody has
 * paid yet, is no money that was spent.
 */
const EVERYBODY = Prisma.sql`
    SELECT c.id, c.name, c.email, c.phone, c."createdAt", count(o.id)::int AS orders,
      coalesce(sum(o."totalFils"), 0)::float8 AS "spentFils", max(o."placedAt") AS "lastOrder"
    FROM "Customer" c
    LEFT JOIN "Order" o ON o."customerId" = c.id AND ${onlySales}
    WHERE ${THERE}`;

const SORTED = {
  last: Prisma.sql`"lastOrder" DESC`,
  '-last': Prisma.sql`"lastOrder" ASC`,
  orders: Prisma.sql`orders DESC`,
  '-orders': Prisma.sql`orders ASC`,
  spent: Prisma.sql`"spentFils" DESC`,
  '-spent': Prisma.sql`"spentFils" ASC`,
};
export const CLIENT_SORTS = Object.keys(SORTED) as (keyof typeof SORTED)[];

/** One page of the clients, or of those a search has found, and how many there are. Who has never ordered has no last order. */
export async function listClients({ q, sort, ...asked }: { page: number; q: string; sort: keyof typeof SORTED }) {
  const found = readSearch(q).map((ways) => Prisma.sql`AND c.search LIKE ANY (${ways.map((one) => `%${one}%`)})`);
  const those = found.length > 0 ? Prisma.join(found, ' ') : Prisma.empty;
  const [{ count }] = await db.$queryRaw<[{ count: number }]>`
    SELECT count(*)::int AS count FROM "Customer" c WHERE ${THERE} ${those}`;
  const page = pageOf(asked.page, count);
  const clients = await db.$queryRaw<Client[]>`
    ${EVERYBODY} ${those}
    GROUP BY c.id
    ORDER BY ${SORTED[sort]} NULLS LAST, c."createdAt" DESC, c.id
    LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;
  return { clients, count, page, pages: pagesOf(count) };
}

/** So many clients for a file, the newest first, after the one that came last. */
export const nextClients = (take: number, last?: string) => db.$queryRaw<Client[]>`
    ${EVERYBODY} ${last ? Prisma.sql`AND c.id < ${last}` : Prisma.empty}
    GROUP BY c.id
    ORDER BY c.id DESC
    LIMIT ${take}`;

/** One client with one page of their orders, all of them, and their codes with how often they have used each. */
export const getClient = cache((id: string, page: number) =>
  db.customer.findFirst({
    where: { id, ...isThere },
    include: {
      _count: { select: { orders: true } },
      orders: {
        orderBy: NEWEST_FIRST,
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          number: true,
          placedAt: true,
          status: true,
          totalFils: true,
          branchId: true,
          items: { orderBy: { id: 'asc' }, select: { quantity: true, nameEn: true, nameAr: true } },
        },
      },
      codes: {
        orderBy: [{ addedAt: 'desc' }, { discountCodeId: 'asc' }],
        include: { discountCode: { include: { _count: { select: { orders: { where: usesOf(id) } } } } } },
      },
    },
  }),
);

/** The codes somebody can still be given: those that are active, and that they do not have yet (FR-ACL-03). */
export const listCodesToGive = (customerId: string, now: Date) =>
  db.discountCode.findMany({
    where: {
      isActive: true,
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      customers: { none: { customerId } },
    },
    orderBy: { createdAt: 'desc' },
  });
