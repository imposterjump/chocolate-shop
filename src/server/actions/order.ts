'use server';

import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { ID } from '@/lib/key';
import { Finding, Token } from '@/lib/order-schema';
import { fail, ok } from '@/lib/result';
import { isOver } from '@/lib/status';
import { addressOfVisitor } from '../address';
import { db } from '../db';
import { tellLater } from '../notifications/later';
import { getOrderByToken } from '../queries/orders';
import { Device } from '../rules/devices';
import { orderAgain } from '../services/again';
import { saveDevice } from '../services/devices';
import { mayTry } from '../services/limits';
import { closePayments } from '../services/payments';
import { cancelByCustomer } from '../services/status';
import { customerAction, shopAction } from './wire';

/** "Cancel order". No payment page stays open for an order that is gone. NOT_FOUND: it was cancelled already. */
export const cancelOrder = shopAction('cancelOrder', Token, async ({ token }, { now }) => {
  const order = await getOrderByToken(token, now);
  if (order?.status === 'AWAITING_PAYMENT') await closePayments(db, order.id, now);
  const answer = await cancelByCustomer(db, token, now);
  if (!answer.ok) return answer;
  if (answer.data.wasPlaced) tellLater(answer.data.orderId, 'withdrawn');
  return ok(undefined);
});

/** "Tell me when it leaves": this device, for this order alone, in the language of the page. */
export const followOrder = shopAction(
  'followOrder',
  Token.extend({ device: Device }),
  async ({ token, device }, { now }) => {
    const order = await getOrderByToken(token, now);
    if (!order || isOver(order.status)) return fail({ code: 'NOT_FOUND' });
    if (!(await mayTry(db, 'device', await addressOfVisitor(), now))) return fail({ code: 'RATE_LIMITED' });
    await saveDevice(db, device, { orderId: order.id }, await getLocale());
    return ok(undefined);
  },
);

/** "Find my order": its secret, for whoever knows number and email. Which of the two was wrong is never said. */
export const findOrder = shopAction('findOrder', Finding, async ({ number, email }, { now }) => {
  // The address first: once it is refused, it uses up nobody's email
  if (!(await mayTry(db, 'findAddress', await addressOfVisitor(), now)) || !(await mayTry(db, 'find', email, now))) {
    return fail({ code: 'RATE_LIMITED' });
  }
  const order = await db.order.findFirst({ where: { number, contactEmail: email }, select: { token: true } });
  return order ? ok(order.token) : fail({ code: 'NOT_FOUND' });
});

/** "Order it again", for an order of the account. */
export const repeatOrder = customerAction(
  'repeatOrder',
  z.object({ id: z.string().regex(ID) }),
  async ({ id }, { user, now }) => {
    const again = await orderAgain(db, { id, customer: { userId: user.id } }, await getLocale(), now);
    return again ? ok(again) : fail({ code: 'NOT_FOUND' });
  },
);

/** The same for the last order of this browser, which knows its secret. */
export const repeatLast = shopAction('repeatLast', z.object({}), async (_, { now }) => {
  const read = Token.safeParse({ token: (await cookies()).get('last_order')?.value });
  const again = read.success && (await orderAgain(db, read.data, await getLocale(), now));
  return again ? ok(again) : fail({ code: 'NOT_FOUND' });
});
