import 'server-only';
import { PAGE_SIZE } from '@/lib/limits';
import { whereOver } from '@/lib/status';
import { db } from '../db';
import { checkCode } from '../rules/codes';
import { everything } from './orders';

/** Earlier orders are shown this many at a time. */
export const STEP = 10;

/**
 * All that belongs to an account. Every question is about the customer of whoever is signed in, so nobody can ask for
 * somebody else's (FR-ACC-01).
 */
export async function getAccount(userId: string, show: number, now: Date) {
  const mine = { customer: { userId } };
  const [customer, running, earlier, codes] = await Promise.all([
    db.customer.findUnique({ where: { userId } }),
    db.order.findMany({
      where: { ...mine, status: whereOver(false) },
      orderBy: [{ dueFrom: 'asc' }, { id: 'asc' }],
      take: PAGE_SIZE,
      include: everything,
    }),
    db.order.findMany({
      where: { ...mine, status: whereOver(true) },
      orderBy: [{ placedAt: 'desc' }, { id: 'desc' }],
      take: show + 1, // one more says whether there are older ones
      select: {
        id: true,
        token: true,
        placedAt: true,
        status: true,
        totalFils: true,
        items: { orderBy: { id: 'asc' }, select: { quantity: true, nameEn: true, nameAr: true } },
      },
    }),
    getCodesOf(userId, now),
  ]);
  return { customer, running, earlier: earlier.slice(0, show), hasMore: earlier.length > show, codes };
}

export type AccountCode = Awaited<ReturnType<typeof getCodesOf>>[number];

/** The codes of an account that can be used now, whatever is in the cart (FR-ACC-03). */
export async function getCodesOf(userId: string, now: Date) {
  const owned = await db.customerCode.findMany({
    where: { customer: { userId } },
    orderBy: [{ addedAt: 'desc' }, { discountCodeId: 'asc' }],
    include: { discountCode: true },
  });
  if (owned.length === 0) return [];
  const uses = {
    discountCodeId: { in: owned.map((one) => one.discountCodeId) },
    status: { not: 'CANCELLED' },
  } as const;
  const [all, mine] = await Promise.all([
    db.order.groupBy({ by: ['discountCodeId'], where: uses, _count: true }),
    db.order.groupBy({ by: ['discountCodeId'], where: { ...uses, customer: { userId } }, _count: true }),
  ]);
  const countIn = (counts: typeof all, id: string) => counts.find((one) => one.discountCodeId === id)?._count ?? 0;
  return owned
    .map(({ discountCode }) => discountCode)
    .filter((code) => {
      const [used, usedByCustomer] = [countIn(all, code.id), countIn(mine, code.id)];
      return !checkCode(code, { subtotalFils: Number.POSITIVE_INFINITY, used, usedByCustomer, isAssigned: true, now });
    });
}
