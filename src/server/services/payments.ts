import 'server-only';
import type { Order } from '@/generated/prisma/client';
import { env } from '@/lib/env';
import { MAX_OPEN_CASH_ORDERS } from '@/lib/limits';
import { fail, ok, type Result } from '@/lib/result';
import type { Database, Db } from '../db';
import { log, traceOf } from '../log';
import { tellLater } from '../notifications/later';
import { provider } from '../payments/provider';
import { listRefunds } from '../queries/payments';
import { mayTry } from './limits';
import { countOpenCashOrders } from './orders';
import { changeStatus } from './status';
import { takeStock } from './stock';

const isWaiting = ({ status, paymentExpiresAt }: Order, now: Date) =>
  status === 'AWAITING_PAYMENT' && paymentExpiresAt !== null && paymentExpiresAt > now;

/** Opens a payment page, one row for every attempt. NOT_FOUND: no order waits for a payment here, its page knows more. */
export async function startPayment(db: Db, token: string, now: Date): Promise<Result<{ redirectUrl: string }>> {
  const order = await db.order.findUnique({ where: { token } });
  if (!order || !isWaiting(order, now)) return fail({ code: 'NOT_FOUND' });
  const { redirectUrl, ref } = await provider.start(order);
  const attempt = { orderId: order.id, provider: env.PAYMENT_PROVIDER, providerRef: ref, amountFils: order.totalFils };
  await db.payment.create({ data: attempt });
  return ok({ redirectUrl });
}

/**
 * The address of a new payment page. Undefined: there is nothing to pay, or it was tried too often, or the gateway is
 * silent. Then the page of the order offers "Finish paying".
 */
export async function openPayment(db: Db, { orderId, token }: { orderId: string; token: string }, now: Date) {
  if (!(await mayTry(db, 'pay', token, now))) return;
  try {
    const page = await startPayment(db, token, now);
    return page.ok ? page.data.redirectUrl : undefined;
  } catch (error) {
    log.error({ orderId, ...traceOf(error) }, 'the gateway opens no payment page');
  }
}

type Report = { provider: string; ref: string; amountFils: number; result: 'PAID' | 'FAILED'; now: Date };
/** isNew: only now it is an order, and everybody is told */
type Recorded = { orderId: string; outcome: 'DONE' | 'KNOWN' | 'REFUND_NEEDED'; isNew?: boolean };

/**
 * A gateway reports a payment, maybe twice, late, or after the customer has changed their mind. The only place that makes
 * an order paid by card (ARCHITECTURE 7.8). What arrived is always kept: money that belongs to no order is given back.
 * Null: nobody knows this payment. Whoever finds a payment comes here, so this is also where its order is told about.
 */
export async function recordPayment(db: Database, report: Report): Promise<Recorded | null> {
  const recorded = await db.$transaction((tx) => record(tx, report));
  if (recorded?.isNew) tellLater(recorded.orderId, 'placed');
  return recorded;
}

/** The same inside a transaction, and nobody is told: the sample orders are weeks old. */
export async function record(tx: Db, { provider, ref, amountFils, result, now }: Report): Promise<Recorded | null> {
  const attempt = await tx.payment.findUnique({
    where: { provider_providerRef: { provider, providerRef: ref } },
    select: { id: true, orderId: true },
  });
  if (!attempt) {
    log.warn({ provider, ref }, 'nobody knows this payment');
    return null;
  }
  const { id, orderId } = attempt;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR NO KEY UPDATE`;
  const { count } = await tx.payment.updateMany({
    where: { id, status: { in: result === 'PAID' ? ['UNPAID', 'FAILED'] : ['UNPAID'] } },
    data: { status: result, ...(result === 'PAID' && { amountFils }) }, // what arrived
  });
  if (count === 0) return { orderId, outcome: 'KNOWN' };
  const event = { orderId, by: 'SYSTEM', createdAt: now } as const;
  await tx.orderEvent.create({ data: { ...event, type: 'PAYMENT', failed: result === 'FAILED' } });
  if (result === 'FAILED') return { orderId, outcome: 'DONE' }; // the order goes on waiting, for another card

  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (amountFils !== order.totalFils) log.error({ orderId, amountFils }, 'this is not the total of the order');
  else if (await mayBePaid(tx, order)) {
    // It waited, or comes back: then it is a new order now
    const isNew = order.status === 'AWAITING_PAYMENT' || order.status === 'CANCELLED';
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentMethod: 'CARD', // also when the customer had changed to cash. Nothing to collect at the door
        paymentStatus: 'PAID',
        paymentExpiresAt: null,
        ...(isNew && { status: 'NEW', cancelledAt: null }),
      },
    });
    if (isNew) {
      await tx.orderEvent.create({ data: { ...event, type: 'STATUS', fromStatus: order.status, toStatus: 'NEW' } });
    }
    return { orderId, outcome: 'DONE', isNew };
  }
  return { orderId, outcome: 'REFUND_NEEDED' };
}

/** Whether this money can still pay the order. If its time was over meanwhile, the boxes have to be taken once more. */
async function mayBePaid(tx: Db, order: Order & { items: { productId: string | null; quantity: number }[] }) {
  if (order.paymentStatus === 'PAID') return false;
  if (order.status !== 'CANCELLED') return true;
  const last = await tx.orderEvent.findFirst({
    where: { orderId: order.id, type: 'STATUS', toStatus: 'CANCELLED' },
    orderBy: { createdAt: 'desc' },
  });
  if (last?.by !== 'SYSTEM') return false; // a person has cancelled it, also with "Change order"
  // Nothing is thrown here: that would also undo that the money has arrived
  return (await takeStock(tx, order.items, order.locale)) === null;
}

/**
 * Before an order that nobody has paid is let go: closes every payment page that is still open, so that nobody pays for
 * an order that is gone. PAID: the customer was faster, and the order is paid now.
 */
export async function closePayments(db: Database, orderId: string, now: Date): Promise<'CLOSED' | 'PAID'> {
  const open = await db.payment.findMany({ where: { orderId, status: { in: ['UNPAID', 'FAILED'] } } });
  let answer: 'CLOSED' | 'PAID' = 'CLOSED';
  for (const { provider: name, providerRef: ref, amountFils } of open) {
    if ((await provider.close(ref)) === 'CLOSED') continue;
    await recordPayment(db, { provider: name, ref, amountFils, result: 'PAID', now });
    answer = 'PAID';
  }
  return answer;
}

/** "Pay in cash instead". NOT_FOUND: no order waits for a payment here any more, its page says what became of it. */
export async function switchToCash(db: Database, token: string, now: Date): Promise<Result<{ orderId: string }>> {
  const order = await db.order.findUnique({ where: { token } });
  if (!order || !isWaiting(order, now)) return fail({ code: 'NOT_FOUND' });
  const { id: orderId, contactPhone: phone, contactEmail: email } = order;
  if ((await countOpenCashOrders(db, { phone, email })) >= MAX_OPEN_CASH_ORDERS) {
    return fail({ code: 'TOO_MANY_OPEN_ORDERS' });
  }
  if ((await closePayments(db, orderId, now)) === 'PAID') return fail({ code: 'NOT_FOUND' });
  // Taken on without a payment it becomes a cash order (BR-29)
  const by = { type: 'CUSTOMER' } as const;
  const answer = await changeStatus(db, { orderId, expected: 'AWAITING_PAYMENT', to: 'NEW', by, now });
  return answer.ok ? ok({ orderId }) : fail({ code: 'NOT_FOUND' });
}

/** "Change order", or Back to the checkout. FREE: go on there. ORDERED: it is an order by now, show it. */
export async function changeOrder(db: Database, token: string, now: Date): Promise<'FREE' | 'ORDERED'> {
  const order = await db.order.findUnique({ where: { token }, select: { id: true, status: true } });
  if (!order || order.status === 'CANCELLED') return 'FREE';
  if (order.status !== 'AWAITING_PAYMENT') return 'ORDERED';
  if ((await closePayments(db, order.id, now)) === 'PAID') return 'ORDERED';
  const by = { type: 'CUSTOMER' } as const; // not SYSTEM: money that arrives later does not bring it back
  await changeStatus(db, { orderId: order.id, expected: 'AWAITING_PAYMENT', to: 'CANCELLED', by, now });
  return changeOrder(db, token, now); // it does not wait any more, whoever was faster
}

/** Lets go of the card orders whose 30 minutes are over, all of them or only this one (BR-08). */
export async function expireUnpaidOrders(db: Database, now: Date, orderId?: string) {
  const over = await db.order.findMany({
    where: { id: orderId, status: 'AWAITING_PAYMENT', paymentExpiresAt: { lte: now } },
    select: { id: true },
    orderBy: { paymentExpiresAt: 'asc' },
    take: 100,
  });
  const by = { type: 'SYSTEM' } as const;
  for (const { id } of over) {
    try {
      if ((await closePayments(db, id, now)) === 'PAID') continue;
      await changeStatus(db, { orderId: id, expected: 'AWAITING_PAYMENT', to: 'CANCELLED', by, now });
    } catch (error) {
      log.error({ orderId: id, ...traceOf(error) }, 'an order could not expire'); // the others can
    }
  }
}

/**
 * The owner has given money back in the gateway. NOT_FOUND: this payment is not one of those that have to be given back,
 * or somebody has done it already. A cancelled order is settled once nothing of it is left to give back.
 */
export const giveBackPayment = (
  db: Database,
  paymentId: string,
  userId: string,
  now: Date,
): Promise<Result<undefined>> =>
  db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId }, select: { orderId: true } });
    if (!payment) return fail({ code: 'NOT_FOUND' });
    const { orderId } = payment;
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR NO KEY UPDATE`;
    const open = await listRefunds(orderId, tx);
    if (!open.some(({ id }) => id === paymentId)) return fail({ code: 'NOT_FOUND' });
    await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUNDED' } });
    if (open.length === 1) {
      const where = { id: orderId, status: 'CANCELLED', paymentStatus: 'PAID' } as const;
      await tx.order.updateMany({ where, data: { paymentStatus: 'REFUNDED' } });
    }
    const event = { orderId, type: 'PAYMENT', by: 'TEAM', actorId: userId, createdAt: now } as const;
    await tx.orderEvent.create({ data: event });
    return ok(undefined);
  });
