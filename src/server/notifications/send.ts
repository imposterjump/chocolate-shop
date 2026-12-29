import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { Actor } from '@/lib/types';
import { db } from '../db';
import { log, traceOf } from '../log';
import { getSettings } from '../queries/settings';
import { everything } from '../queries/whole-order';
import { type ForCustomer, isTrue, type Message } from '../rules/messages';
import { sendMail } from './mail';
import { orderMail } from './messages';
import { tellCustomer, tellTeam } from './push';

/** What is to be told. "placed": the order is there or paid. "withdrawn": the customer has cancelled it. The team hears both. */
export type News = 'placed' | 'withdrawn' | ForCustomer;

const whole = { ...everything, customer: { select: { userId: true, locale: true } } } satisfies Prisma.OrderInclude;
type Order = Prisma.OrderGetPayload<{ include: typeof whole }>;
const read = (id: string) => db.order.findUnique({ where: { id }, include: whole });

/**
 * Tells everybody who should hear of it (ARCHITECTURE 12). It never throws: a mail server that is silent stops no order.
 * What is not true any more by now is left out.
 */
export async function tellAbout(orderId: string, news: News) {
  try {
    const order = await read(orderId);
    if (!order) return;
    const message = news === 'placed' ? 'received' : news === 'withdrawn' ? 'cancelled' : news;
    if (!isTrue(message, order)) return;
    const now = new Date();
    await Promise.all([
      send(order, message, { type: 'SYSTEM' }),
      message !== 'received' && tellCustomer(order, message, now),
      news === 'placed' && send(order, 'team', { type: 'SYSTEM' }),
      news === 'placed' && tellTeam(order, 'new', now),
      news === 'withdrawn' && tellTeam(order, 'cancelled', now),
    ]);
  } catch (error) {
    log.error({ orderId, news, ...traceOf(error) }, 'nobody was told');
  }
}

/** "Send again", with the data of today. False: there is no such message for this order now. */
export async function sendAgain(orderId: string, message: Message, by: Actor) {
  const order = await read(orderId);
  if (!order || !isTrue(message, order)) return false;
  await send(order, message, by);
  return true;
}

/** Sends one email and writes into the history of the order how that went. */
async function send(order: Order, message: Message, by: Actor) {
  const { id: orderId, customer } = order;
  const shop = await getSettings();
  const isForTeam = message === 'team';
  // Whoever has an account has chosen a language there
  const locale = isForTeam ? shop.teamLocale : customer.userId ? customer.locale : order.locale;
  let failed = false;
  try {
    const mail = await orderMail(message, order, { shop, locale, now: new Date() });
    await sendMail(isForTeam ? shop.email : order.contactEmail, mail);
  } catch (error) {
    failed = true;
    log.error({ orderId, message, ...traceOf(error) }, 'an email was not sent');
  }
  const actorId = by.type === 'TEAM' ? by.userId : null;
  await db.orderEvent.create({ data: { orderId, type: 'NOTIFICATION', by: by.type, actorId, message, failed } });
}
