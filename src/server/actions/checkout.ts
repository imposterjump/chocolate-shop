'use server';

import { cookies } from 'next/headers';
import { z } from 'zod';
import { PaymentMethod } from '@/generated/prisma/enums';
import { type Locale, routing } from '@/i18n/routing';
import { env } from '@/lib/env';
import { Details, Token } from '@/lib/order-schema';
import { fail, ok } from '@/lib/result';
import { text } from '@/lib/text';
import { addressOfVisitor } from '../address';
import { db } from '../db';
import { log, traceOf } from '../log';
import { takesCards } from '../payments/provider';
import { giveBack, mayTry } from '../services/limits';
import { findByKey, placeOrder } from '../services/orders';
import { changeOrder, startPayment } from '../services/payments';
import { CartLines } from '../services/quote';
import { shopAction } from './wire';

const DAY = 24 * 60 * 60;

// The service trusts all of this: nothing that is wrong may pass here
const Asked = z.object({
  key: z.string().regex(/^\d{1,10}(-\d{1,10}){3}$/), // as newKey makes it
  lines: CartLines,
  details: Details,
  code: text(40)
    .transform((typed) => typed || undefined)
    .optional(),
  totalSeenFils: z.int().min(0),
  when: z.object({ day: z.iso.date(), windowId: z.string().max(50) }),
  timeSeen: z.object({ from: z.date(), until: z.date() }),
  payment: z.enum(PaymentMethod),
  locale: z.enum(routing.locales),
});

/**
 * "Place order" (ARCHITECTURE 7.4). Whoever asks again with the same key gets the same order, before anything is counted
 * or refused: they may never have heard that it was placed.
 */
export const sendOrder = shopAction('sendOrder', Asked, async ({ details, ...order }, { now }) => {
  const { key, code, payment, locale } = order;
  const first = await findByKey(db, key);
  if (first) return ok(await follow(first, locale, now));
  if (payment === 'CARD' && !takesCards) return fail({ code: 'VALIDATION', field: 'payment' });

  // Each is counted before it is known how it ends (services/limits.ts)
  const address = await addressOfVisitor();
  const buyer = [details.contact.phone, details.contact.email];
  const isWithin = await Promise.all([
    mayTry(db, 'orderAddress', address, now),
    ...buyer.map((who) => mayTry(db, 'order', who, now)),
    code === undefined || mayTry(db, 'codeAddress', address, now), // otherwise codes could be tried here
  ]);
  const isTooMuch = isWithin.includes(false);
  const answer = isTooMuch ? fail({ code: 'RATE_LIMITED' }) : await placeOrder(db, { ...order, ...details }, { now });
  const refusal = answer.ok ? undefined : answer.error.code;
  if (code && refusal !== 'CODE_UNKNOWN') await giveBack(db, 'codeAddress', address);
  if (answer.ok) return ok(await follow(answer.data, locale, now));
  // Nothing was ordered. Otherwise anybody could lock out a phone or an email that is not theirs
  await Promise.all(buyer.map((who) => giveBack(db, 'order', who)));
  return answer;
});

/** This browser remembers its order, and hears where to go next: to the payment page, or to the page of the order. */
async function follow(order: { orderId: string; token: string; isOld: boolean }, locale: Locale, now: Date) {
  const { token, isOld } = order;
  const kept = { sameSite: 'lax', secure: env.APP_URL.startsWith('https') } as const;
  const jar = await cookies();
  jar.set('last_order', token, { ...kept, httpOnly: true, maxAge: 90 * DAY });
  jar.set('entry', '1', { ...kept, maxAge: 180 * DAY }); // they know the shop, no welcome any more
  return { token, isOld, next: (await openPayment(order, now)) ?? `/${locale}/orders/${token}` };
}

/** Undefined: it is paid in cash. Or the gateway is silent, then the page of the order offers "Finish paying". */
async function openPayment({ orderId, token }: { orderId: string; token: string }, now: Date) {
  if (!(await mayTry(db, 'pay', token, now))) return;
  try {
    const page = await startPayment(db, token, now);
    return page.ok ? page.data.redirectUrl : undefined;
  } catch (error) {
    log.error({ orderId, ...traceOf(error) }, 'the gateway opens no payment page');
  }
}

/** The checkout is opened again after an order was placed from this cart: may it go on, or is it an order by now? */
export const reopenOrder = shopAction('reopenOrder', Token, async ({ token }, { now }) =>
  ok(await changeOrder(db, token, now)),
);
