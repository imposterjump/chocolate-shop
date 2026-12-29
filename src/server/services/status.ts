import 'server-only';
import type { OrderStatus } from '@/generated/prisma/enums';
import type { Locale } from '@/i18n/routing';
import { dubaiDay } from '@/lib/dates';
import { type Failure, fail, ok, Refusal, type Result, settle } from '@/lib/result';
import type { Actor, When } from '@/lib/types';
import type { Database, Db } from '../db';
import { getTimes } from '../queries/times';
import { type ForCustomer, messageOf } from '../rules/messages';
import { effectsOf } from '../rules/status';
import { findTime, teamMayChoose } from '../rules/times';
import { lockTime } from './places';
import { giveBackStock, takeStock } from './stock';

type Input = {
  orderId: string;
  /** What the page showed. If somebody was faster, nothing is changed */
  expected: OrderStatus;
  to: OrderStatus;
  by: Actor;
  /** Only used where the order needs a new time */
  when?: When;
  note?: string;
  /** In which language an item is named that cannot be taken again */
  locale?: Locale;
  now: Date;
};
type Told = 'CODE_LIMIT' | 'SLOT_FULL';

/**
 * Moves an order to another status, with everything that comes along (ARCHITECTURE 7.5). A full time and a code that is
 * used up do not stop the team, they are only told. "message" is what the customer may hear of it, sent by the action.
 */
export async function changeStatus(
  db: Database,
  input: Input,
): Promise<Result<{ told: Told[]; message: ForCustomer | null }>> {
  const { expected, to, when, now } = input;
  if (to === expected || to === 'AWAITING_PAYMENT') return fail({ code: 'VALIDATION', field: 'to' });
  const newTime = when && (await readTime(when, now));
  if (when && !newTime) return fail({ code: 'SLOT_UNAVAILABLE' });
  return settle(() => db.$transaction((tx) => change(tx, input, newTime)));
}

/** The team may choose every time that is not over. The hours of a pickup are the same as those of a delivery. */
export async function readTime(when: When, now: Date) {
  const times = (await getTimes(now)).delivery;
  const time = findTime(times, when);
  return time && teamMayChoose(times, when, now)
    ? { dueFrom: time.from, dueUntil: time.until, windowId: when.windowId }
    : undefined;
}

async function change(tx: Db, input: Input, newTime: Awaited<ReturnType<typeof readTime>>) {
  const { orderId, to, by, note, locale = 'en', now } = input;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR NO KEY UPDATE`;
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) throw new Refusal({ code: 'NOT_FOUND' });
  if (order.status !== input.expected) throw new Refusal(await whoWasFaster(tx, order));

  const effects = effectsOf({ ...order, isLate: order.dueUntil <= now }, to);
  if (effects.needsNewTime && !newTime) throw new Refusal({ code: 'VALIDATION', field: 'when' });
  const time = effects.needsNewTime ? newTime : undefined;
  const isMoved = time && (+time.dueFrom !== +order.dueFrom || +time.dueUntil !== +order.dueUntil);
  const { dueFrom, windowId } = await tx.order.update({
    where: { id: orderId },
    data: {
      status: to,
      cancelledAt: to === 'CANCELLED' ? now : null,
      deliveredAt: to === 'DELIVERED' ? now : null,
      ...(effects.becomesCash && { paymentMethod: 'CASH', paymentExpiresAt: null }),
      ...(effects.payment && { paymentStatus: effects.payment }),
      ...time,
      ...(isMoved && { timeChangedAt: now }), // the same time once more is no news for the customer
      events: {
        create: {
          type: 'STATUS',
          by: by.type,
          actorId: by.type === 'TEAM' ? by.userId : null,
          fromStatus: order.status,
          toStatus: to,
          message: note,
          createdAt: now,
        },
      },
    },
  });

  // From here on this order is one of those that are counted. Locked in the order of ARCHITECTURE 7.4: time, items, code
  const told: Told[] = [];
  const needsPlace = !order.branchId && (time || effects.stock === 'TAKE');
  const place = needsPlace && windowId && (await lockTime(tx, { day: dubaiDay(dueFrom), windowId }));
  if (place && place.booked > place.max) told.push('SLOT_FULL');

  if (effects.stock === 'GIVE_BACK') await giveBackStock(tx, order.items);
  if (effects.stock === 'TAKE') {
    const missing = await takeStock(tx, order.items, locale);
    if (missing) throw new Refusal(missing);
    if (order.discountCodeId && (await isOverused(tx, order.discountCodeId))) told.push('CODE_LIMIT');
  }
  const isPickup = order.branchId !== null;
  return { told, message: messageOf({ from: order.status, to, isPickup, hasNewTime: Boolean(isMoved) }) };
}

/** Who changed the order while somebody else was looking at it. The timer and the payment have no name. */
export async function whoWasFaster(
  tx: Db,
  order: { id: string; status: OrderStatus; contactName: string },
): Promise<Failure> {
  const last = await tx.orderEvent.findFirstOrThrow({
    where: { orderId: order.id, type: 'STATUS', toStatus: order.status },
    orderBy: { createdAt: 'desc' },
    include: { actor: { select: { name: true } } },
  });
  const name = last.by === 'CUSTOMER' ? order.contactName : (last.actor?.name ?? '');
  return { code: 'STATUS_CHANGED', details: { by: last.by, name, time: last.createdAt.toISOString() } };
}

async function isOverused(tx: Db, id: string) {
  await tx.$queryRaw`SELECT id FROM "DiscountCode" WHERE id = ${id} FOR NO KEY UPDATE`;
  const { usageLimit } = await tx.discountCode.findUniqueOrThrow({ where: { id } });
  const used = await tx.order.count({ where: { discountCodeId: id, status: { not: 'CANCELLED' } } });
  return usageLimit !== null && used > usageLimit;
}

const CUSTOMER_MAY_CANCEL: OrderStatus[] = ['NEW', 'AWAITING_PAYMENT'];

/**
 * Until the team begins (BR-09). The customer never reads who of the team was faster, only that it is too late. An order
 * that is cancelled already is NOT_FOUND: there is nothing to cancel any more, and its page says so. wasPlaced: it was an
 * order until now. Of one that was never paid nobody has heard.
 */
export async function cancelByCustomer(
  db: Database,
  token: string,
  now: Date,
): Promise<Result<{ orderId: string; wasPlaced: boolean }>> {
  for (;;) {
    const order = await db.order.findUnique({ where: { token }, select: { id: true, status: true } });
    if (!order || order.status === 'CANCELLED') return fail({ code: 'NOT_FOUND' });
    if (!CUSTOMER_MAY_CANCEL.includes(order.status)) return fail({ code: 'TOO_LATE' });
    const { id: orderId, status: expected } = order;
    const answer = await changeStatus(db, { orderId, expected, to: 'CANCELLED', by: { type: 'CUSTOMER' }, now });
    if (answer.ok) return ok({ orderId, wasPlaced: expected !== 'AWAITING_PAYMENT' });
    // It was changed in this very moment, for example paid. Then it is read again
    if (answer.error.code !== 'STATUS_CHANGED') return answer;
  }
}

/** What the team writes down for itself. The customer never sees it. */
export async function addNote(db: Db, orderId: string, message: string, userId: string, now: Date) {
  const order = await db.order.findUnique({ where: { id: orderId }, select: { id: true } });
  if (!order) return fail({ code: 'NOT_FOUND' });
  await db.orderEvent.create({ data: { orderId, type: 'NOTE', by: 'TEAM', actorId: userId, message, createdAt: now } });
  return ok(undefined);
}
