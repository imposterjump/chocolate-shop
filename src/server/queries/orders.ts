import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { PAGE_SIZE } from '@/lib/limits';
import { Token } from '@/lib/order-schema';
import type { PhotoInfo } from '@/lib/photo';
import { whereOver } from '@/lib/status';
import { db } from '../db';
import { deviceOrders } from '../device-orders';
import { expireUnpaidOrders } from '../services/payments';
import { currentCustomerId } from './account';
import { everything } from './whole-order';

export type FullOrder = Prisma.OrderGetPayload<{ include: typeof everything }>;

/**
 * An order with all that belongs to it, for whoever has its link. One that has waited too long for its payment is let go
 * first: nobody may be asked to pay for boxes that are not held any more.
 */
export async function getOrderByToken(token: string, now: Date): Promise<FullOrder | null> {
  if (!Token.safeParse({ token }).success) return null; // anybody can type an address
  const read = () => db.order.findUnique({ where: { token }, include: everything });
  const order = await read();
  if (order?.status !== 'AWAITING_PAYMENT' || !order.paymentExpiresAt || order.paymentExpiresAt > now) return order;
  await expireUnpaidOrders(db, now, order.id);
  return read();
}

/** Whose orders are asked for: those of an account, and those that this device knows. */
export type Known = { customerId?: string; tokens: string[] };

/** For whoever is looking at the page. */
export async function knownHere(): Promise<Known> {
  const [customerId, tokens] = await Promise.all([currentCustomerId(), deviceOrders()]);
  return { customerId, tokens };
}

/** Null: nobody the shop knows, so nothing is looked for. Most visits are like that. */
function theirs({ customerId, tokens }: Known) {
  const OR: Prisma.OrderWhereInput[] = [];
  if (customerId) OR.push({ customerId });
  if (tokens.length > 0) OR.push({ token: { in: tokens } });
  return OR.length > 0 ? { OR } : null;
}

const NEXT_FIRST = [{ dueFrom: 'asc' }, { id: 'asc' }] satisfies Prisma.OrderOrderByWithRelationInput[];
const NEWEST_FIRST = [{ placedAt: 'desc' }, { id: 'desc' }] satisfies Prisma.OrderOrderByWithRelationInput[];

/**
 * For the first page: the order that comes next, also when it is late (FR-HOM-01), and the last one that has arrived, to
 * have it again (FR-HOM-08). That one is only looked for when nothing comes any more. One whose time to pay is over
 * counts as gone already.
 */
export async function getLatest(known: Known, now: Date) {
  const where = theirs(known);
  if (!where) return { next: null, last: null };
  const next = await db.order.findFirst({
    where: {
      ...where,
      status: whereOver(false),
      NOT: { status: 'AWAITING_PAYMENT', paymentExpiresAt: { lte: now } },
    },
    orderBy: NEXT_FIRST,
    select: { status: true, branchId: true, dueFrom: true, dueUntil: true },
  });
  if (next) return { next, last: null };
  const delivered = { ...where, status: 'DELIVERED' as const };
  return {
    next,
    last: await db.order.findFirst({ where: delivered, orderBy: NEWEST_FIRST, select: { token: true } }),
  };
}

/** Earlier orders are shown this many at a time. */
export const STEP = 10;

/** "My orders" (FR-ORD-04, FR-ACC-01): what is still to come, and below it what is over. */
export async function getMyOrders(known: Known, show = STEP) {
  const where = theirs(known);
  if (!where) return { running: [], earlier: [], hasMore: false };
  const [running, earlier] = await Promise.all([
    db.order.findMany({
      where: { ...where, status: whereOver(false) },
      orderBy: NEXT_FIRST,
      take: PAGE_SIZE,
      include: everything,
    }),
    db.order.findMany({
      where: { ...where, status: whereOver(true) },
      orderBy: NEWEST_FIRST,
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
  ]);
  return { running, earlier: earlier.slice(0, show), hasMore: earlier.length > show };
}
export type MyOrders = Awaited<ReturnType<typeof getMyOrders>>;

/** The photos as they were when it was ordered. As long as an order shows them, nobody removes them (services/cleanup.ts). */
export async function getPhotosOf({ items }: Pick<FullOrder, 'items'>): Promise<Record<string, PhotoInfo>> {
  const keys = items.flatMap(({ imageKey }) => imageKey ?? []);
  const select = { key: true, width: true, height: true, blurDataUrl: true, isCutout: true };
  const photos = await db.productImage.findMany({ where: { key: { in: keys } }, select });
  return Object.fromEntries(photos.map((photo) => [photo.key, photo]));
}
