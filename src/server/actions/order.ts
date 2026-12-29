'use server';

import { Token } from '@/lib/order-schema';
import { ok } from '@/lib/result';
import { db } from '../db';
import { getOrderByToken } from '../queries/orders';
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
