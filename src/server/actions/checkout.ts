'use server';

import { cookies } from 'next/headers';
import { z } from 'zod';
import { PaymentMethod } from '@/generated/prisma/enums';
import { type Locale, routing } from '@/i18n/routing';
import { ENTRY } from '@/lib/entry';
import { env } from '@/lib/env';
import { Details, Token, When } from '@/lib/order-schema';
import { fail, ok } from '@/lib/result';
import { text } from '@/lib/text';
import { addressOfVisitor } from '../address';
import { db } from '../db';
import { tellLater } from '../notifications/later';
import { takesCards } from '../payments/provider';
import { currentCustomerId } from '../queries/account';
import { giveBack, mayTry } from '../services/limits';
import { findByKey, placeOrder } from '../services/orders';
import { changeOrder, openPayment } from '../services/payments';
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
  when: When,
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
  const customerId = await currentCustomerId(); // whoever is signed in finds it in their account, whatever email they typed
  const first = await findByKey(db, key);
  if (first) return ok(await follow(first, locale, now, customerId));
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
  const answer = isTooMuch
    ? fail({ code: 'RATE_LIMITED' })
    : await placeOrder(db, { ...order, ...details }, { customerId, now });
  const refusal = answer.ok ? undefined : answer.error.code;
  if (code && refusal !== 'CODE_UNKNOWN') await giveBack(db, 'codeAddress', address);
  if (answer.ok && !answer.data.isOld) tellLater(answer.data.orderId, 'placed'); // one that waits for its payment: not yet
  if (answer.ok) return ok(await follow(answer.data, locale, now, customerId));
  // Nothing was ordered. Otherwise anybody could lock out a phone or an email that is not theirs
  await Promise.all(buyer.map((who) => giveBack(db, 'order', who)));
  return answer;
});

type Order = { orderId: string; token: string; isOld: boolean };

/**
 * The browser of a guest remembers its order. Whoever is signed in has it in their account, and leaves nothing behind when
 * they sign out. Both hear where to go next: to the payment page, or to the page of the order.
 */
async function follow(order: Order, locale: Locale, now: Date, customerId?: string) {
  const { token, isOld } = order;
  const kept = { sameSite: 'lax', secure: env.APP_URL.startsWith('https') } as const;
  const jar = await cookies();
  if (!customerId) jar.set('last_order', token, { ...kept, httpOnly: true, maxAge: 90 * DAY });
  jar.set(ENTRY.name, '1', ENTRY); // they know the shop, no welcome any more
  return { token, isOld, next: (await openPayment(db, order, now)) ?? `/${locale}/orders/${token}` };
}

/** The checkout is opened again after an order was placed from this cart: may it go on, or is it an order by now? */
export const reopenOrder = shopAction('reopenOrder', Token, async ({ token }, { now }) =>
  ok(await changeOrder(db, token, now)),
);
