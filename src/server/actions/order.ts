'use server';

import { Finding, Token } from '@/lib/order-schema';
import { fail, ok } from '@/lib/result';
import { addressOfVisitor } from '../address';
import { db } from '../db';
import { getOrderByToken } from '../queries/orders';
import { mayTry } from '../services/limits';
import { closePayments } from '../services/payments';
import { cancelByCustomer } from '../services/status';
import { shopAction } from './wire';

/** "Cancel order". No payment page stays open for an order that is gone. NOT_FOUND: it was cancelled already. */
export const cancelOrder = shopAction('cancelOrder', Token, async ({ token }, { now }) => {
  const order = await getOrderByToken(token, now);
  if (order?.status === 'AWAITING_PAYMENT') await closePayments(db, order.id, now);
  const answer = await cancelByCustomer(db, token, now);
  return answer.ok ? ok(undefined) : answer;
});

/** "Find my order": its secret, for whoever knows number and email. Which of the two was wrong is never said. */
export const findOrder = shopAction('findOrder', Finding, async ({ number, email }, { now }) => {
  // The address first: once it is refused, it uses up nobody's email
  if (!(await mayTry(db, 'findAddress', await addressOfVisitor(), now)) || !(await mayTry(db, 'find', email, now))) {
    return fail({ code: 'RATE_LIMITED' });
  }
  const order = await db.order.findFirst({ where: { number, contactEmail: email }, select: { token: true } });
  return order ? ok(order.token) : fail({ code: 'NOT_FOUND' });
});
