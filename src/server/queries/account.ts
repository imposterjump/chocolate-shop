import 'server-only';
import type { Prisma, StoreSettings } from '@/generated/prisma/client';
import type { Draft } from '@/lib/checkout';
import { showPhone } from '@/lib/phone';
import { db } from '../db';
import { checkCode } from '../rules/codes';
import { currentUser, isCustomer } from '../session';
import { NEWEST_FIRST } from './whole-order';

/** The customer who is signed in, for what a guest can do as well. Nobody: undefined. */
export async function currentCustomerId() {
  const user = await currentUser();
  if (!isCustomer(user)) return undefined;
  const customer = await db.customer.findUnique({ where: { userId: user.id }, select: { id: true } });
  return customer?.id;
}

/**
 * What the checkout already knows (FR-CHK-09): who they are, from their account, the way of their last order, and the
 * address of their last delivery to themselves. The address of a gift belongs to its receiver, and the note to the driver.
 * Where the shop does not go any more is left out, and its street with it.
 */
export async function getKnown(
  userId: string,
  offer: Pick<StoreSettings, 'emirates'> & { branches: { id: string }[] },
): Promise<Partial<Draft>> {
  // Anybody can type any email, and of an order that is not paid nobody hears: it counts for nothing here
  const mine = {
    customer: { userId },
    status: { notIn: ['CANCELLED', 'AWAITING_PAYMENT'] },
  } satisfies Prisma.OrderWhereInput;
  const [customer, last, delivery] = await Promise.all([
    db.customer.findUnique({ where: { userId } }),
    db.order.findFirst({ where: mine, orderBy: NEWEST_FIRST, select: { branchId: true } }),
    db.order.findFirst({
      where: { ...mine, branchId: null, recipientName: null },
      orderBy: NEWEST_FIRST,
      select: { emirate: true, area: true, addressLine: true },
    }),
  ]);
  if (!customer) return {};
  const { name, phone, email } = customer;
  const { emirate, area, addressLine } = delivery ?? {};
  const isServed = emirate && offer.emirates.includes(emirate);
  return {
    name,
    email,
    phone: phone ? showPhone(phone) : '',
    isPickup: Boolean(last?.branchId) && offer.branches.length > 0,
    branchId: offer.branches.find(({ id }) => id === last?.branchId)?.id ?? null,
    ...(isServed && { emirate, area: area ?? '', line: addressLine ?? '' }),
  };
}

/**
 * What belongs to an account beside its orders. Every question is about the customer of whoever is signed in, so nobody
 * can ask for somebody else's.
 */
export async function getAccount(userId: string, now: Date) {
  const [customer, codes] = await Promise.all([db.customer.findUnique({ where: { userId } }), getCodesOf(userId, now)]);
  return { customer, codes };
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
    })
    .map(({ id, code, type, value, maxDiscountFils, minSubtotalFils, endsAt }) => {
      return { id, code, type, value, maxDiscountFils, minSubtotalFils, endsAt }; // the browser gets no more than it shows
    });
}
