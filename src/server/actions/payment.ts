'use server';

import { z } from 'zod';
import { Token } from '@/lib/order-schema';
import { fail, ok } from '@/lib/result';
import { db } from '../db';
import { tellLater } from '../notifications/later';
import { isDemo } from '../payments/provider';
import { getOrderByToken } from '../queries/orders';
import { paymentStep } from '../rules/news';
import { openPayment, recordPayment, switchToCash } from '../services/payments';
import { shopAction } from './wire';

/** Asked again and again while nobody knows whether a payment has arrived. */
export const getPaymentStep = shopAction('getPaymentStep', Token, async ({ token }, { now }) => {
  const order = await getOrderByToken(token, now);
  return order ? ok(paymentStep(order)) : fail({ code: 'NOT_FOUND' });
});

const Result = Token.extend({ result: z.enum(['PAID', 'FAILED']) });

/** The card page of the demonstration tells its result here. A real gateway reports to a webhook instead. */
export const finishDemoPayment = shopAction('finishDemoPayment', Result, async ({ token, result }, { now }) => {
  if (!isDemo) return fail({ code: 'NOT_ALLOWED' });
  const order = await getOrderByToken(token, now);
  const attempt = order?.payments.at(-1);
  if (order?.status === 'AWAITING_PAYMENT' && attempt) {
    const { provider, providerRef: ref, amountFils } = attempt;
    await recordPayment(db, { provider, ref, amountFils, result, now });
  }
  return getPaymentStep({ token });
});

/** "Finish paying", on the page of the order. NOT_FOUND: it does not wait any more, and its page says why. */
export const finishPaying = shopAction('finishPaying', Token, async ({ token }, { now }) => {
  const order = await getOrderByToken(token, now);
  if (order?.status !== 'AWAITING_PAYMENT') return fail({ code: 'NOT_FOUND' });
  const next = await openPayment(db, { orderId: order.id, token }, now);
  return next ? ok(next) : fail({ code: 'UNKNOWN' });
});

export const payInCash = shopAction('payInCash', Token, async ({ token }, { now }) => {
  const answer = await switchToCash(db, token, now);
  if (answer.ok) tellLater(answer.data.orderId, 'placed');
  return answer;
});
