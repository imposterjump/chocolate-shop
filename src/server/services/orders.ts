import 'server-only';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import { MAX_OPEN_CASH_ORDERS, MAX_QUANTITY, PAYMENT_MINUTES } from '@/lib/limits';
import { isUaeMobile } from '@/lib/phone';
import { type Failure, fail, ok, Refusal, type Result } from '@/lib/result';
import { RUNNING } from '@/lib/status';
import type { Contact, PlaceOrderInput, Quote, When } from '@/lib/types';
import type { Database, Db } from '../db';
import { getBranches, getSettings } from '../queries/settings';
import { getTimes } from '../queries/times';
import { checkTime, findTime } from '../rules/times';
import { lockTime } from './places';
import { loadCode, quoteCart } from './quote';
import { takeStock } from './stock';

type Context = { customerId?: string; now: Date }; // the customer only when signed in
/** isOld: it was there already, so it is not known whether it is what was asked for this time */
type Placed = { orderId: string; number: number; token: string; isOld: boolean };

/** The order that was placed with this key. The same key never makes a second one. */
export async function findByKey(db: Db, key: string): Promise<Placed | null> {
  const order = await db.order.findUnique({ where: { idempotencyKey: key } });
  return order && { orderId: order.id, number: order.number, token: order.token, isOld: true };
}

/**
 * Places an order, or says why it cannot be placed. The steps, and why the locks come in this order, are in
 * ARCHITECTURE 7.4. Email, push and the payment page follow afterwards, in the action.
 */
export async function placeOrder(db: Database, input: PlaceOrderInput, context: Context): Promise<Result<Placed>> {
  for (let tries = 1; ; tries++) {
    try {
      return ok(await place(db, input, context));
    } catch (error) {
      // The same request came before, or twice at once. Then the first one took the last box, or its key stopped this one
      const first = await findByKey(db, input.key);
      if (first) return ok(first);
      if (error instanceof Refusal) return fail(error.failure);
      // The number it drew belongs to another order (BR-23). Nothing of this try is left, so it begins again
      const isTaken = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
      if (!isTaken || tries === 5) throw error;
    }
  }
}

async function place(db: Database, input: PlaceOrderInput, { customerId, now }: Context) {
  const { contact, locale } = input;
  const isPickup = 'branchId' in input.to;
  const who = { customerId, phone: contact.phone, email: contact.email };
  const quote = await quoteCart(db, input.lines, { isPickup, code: input.code, now, ...who });
  // Nothing to pay is a cash order with nothing to collect
  const order = { ...input, payment: quote.totalFils === 0 ? ('CASH' as const) : input.payment };
  const time = await checkOrder(db, order, quote, now);

  return db.$transaction(async (tx) => {
    if (!isPickup) await takePlace(tx, input.when);
    const missing = await takeStock(tx, quote.lines, locale);
    if (missing) refuse(missing);
    const buyerId = customerId
      ? await fillAccount(tx, customerId, contact)
      : await findOrCreateGuest(tx, contact, locale);
    const discountCodeId = quote.code && (await takeCode(tx, quote.code.code, who, quote.subtotalFils, now));
    return writeOrder(tx, order, quote, { ...time, customerId: buyerId, discountCodeId, now });
  });
}

function refuse(failure: Failure): never {
  throw new Refusal(failure);
}

/** Everything that can be said before anything is locked. Gives the two moments of the chosen time. */
async function checkOrder(db: Db, input: PlaceOrderInput, quote: Quote, now: Date) {
  const { to, when, timeSeen, contact } = input;
  if (quote.paused) refuse({ code: 'ORDERS_PAUSED' });

  const [settings, branches, times] = await Promise.all([getSettings(), getBranches(), getTimes(now)]);
  const isPickup = 'branchId' in to;
  if (isPickup && !branches.some(({ id }) => id === to.branchId)) refuse({ code: 'PICKUP_CLOSED' });
  if (!isPickup && !settings.emirates.includes(to.emirate))
    refuse({ code: 'AREA_CLOSED', details: { place: to.emirate } });

  const list = isPickup ? times.pickup : times.delivery;
  const time = list && findTime(list, when);
  const wrong = list && checkTime(list, when);
  if (wrong === 'SLOT_TOO_SOON') {
    refuse({ code: wrong, details: { hours: isPickup ? settings.pickupHoursAhead : settings.deliveryHoursAhead } });
  }
  const isAsSeen =
    time?.from.getTime() === timeSeen.from.getTime() && time.until.getTime() === timeSeen.until.getTime();
  if (!time || wrong || !isAsSeen) refuse({ code: wrong ?? 'SLOT_UNAVAILABLE' });

  const mobiles = [contact.phone, contact.recipient?.phone ?? ''];
  if (!isPickup && !mobiles.some(isUaeMobile)) refuse({ code: 'VALIDATION', field: 'contact.phone' }); // for the driver
  const isToCollect = input.payment === 'CASH' && quote.totalFils > 0;
  if (isToCollect && (await countOpenCashOrders(db, contact)) >= MAX_OPEN_CASH_ORDERS) {
    refuse({ code: 'TOO_MANY_OPEN_ORDERS' });
  }

  if (quote.lines.length === 0) refuse({ code: 'VALIDATION', field: 'lines' });
  const problem = quote.problems.find(({ code }) => code !== 'PRICE_CHANGED');
  if (problem) refuse(sayProblem(problem, quote, input.locale));
  // Otherwise one invented order could take every box of the shop
  if (quote.itemCount > MAX_QUANTITY) refuse({ code: 'TOO_MANY_BOXES' });
  if (quote.code?.failure) refuse(quote.code.failure);
  if (quote.totalFils !== input.totalSeenFils)
    refuse({ code: 'PRICE_CHANGED', details: { totalFils: quote.totalFils } });
  return { dueFrom: time.from, dueUntil: time.until };
}

function sayProblem(problem: Quote['problems'][number], { lines }: Quote, locale: Locale): Failure {
  const line = lines.find(({ id }) => id === problem.lineId);
  const extra = 'extraId' in problem && line?.extraNames.find(({ extraId }) => extraId === problem.extraId);
  const name = (extra || line)?.name[locale] ?? '';
  if (problem.code === 'OUT_OF_STOCK') return { code: problem.code, details: { name, count: problem.left } };
  return { code: 'NOT_AVAILABLE', details: { name } };
}

export const countOpenCashOrders = (db: Db, { phone, email }: Pick<Contact, 'phone' | 'email'>) =>
  db.order.count({
    where: {
      paymentMethod: 'CASH',
      status: { in: RUNNING },
      OR: [{ contactPhone: phone }, { contactEmail: email }],
    },
  });

/** Deliveries of one time wait for each other here. */
async function takePlace(tx: Db, when: When) {
  const place = await lockTime(tx, when);
  if (!place) refuse({ code: 'SLOT_UNAVAILABLE' });
  if (place.booked >= place.max) refuse({ code: 'SLOT_FULL' });
}

/** Whoever is signed in stays as they are in their account. Only what is missing there is kept: Apple may send no name. */
async function fillAccount(tx: Db, id: string, { name, phone }: Contact) {
  await tx.customer.updateMany({ where: { id, phone: null }, data: { phone } });
  await tx.customer.updateMany({ where: { id, name: '' }, data: { name } });
  await tx.user.updateMany({ where: { name: '', customer: { id } }, data: { name } });
  return id;
}

/**
 * A guest is known by their email. Two first orders at once find the same one. Name and mobile follow the newest order,
 * but never for somebody with a login: anybody can type any email.
 */
async function findOrCreateGuest(tx: Db, { email, name, phone }: Contact, locale: Locale) {
  await tx.customer.createMany({ data: { email, name, phone, locale }, skipDuplicates: true });
  await tx.customer.updateMany({ where: { email, userId: null }, data: { name, phone } });
  const { id } = await tx.customer.findUniqueOrThrow({ where: { email } });
  return id;
}

/** Asks once more while the row is locked, so that two people never both get the last use. */
async function takeCode(tx: Db, code: string, who: Parameters<typeof loadCode>[2], subtotalFils: number, now: Date) {
  await tx.$queryRaw`SELECT id FROM "DiscountCode" WHERE code = ${code} FOR NO KEY UPDATE`;
  const { counts, failure } = await loadCode(tx, code, who, { subtotalFils, now });
  if (!counts) refuse(failure);
  return counts.id;
}

type Details = { customerId: string; discountCodeId: string | null; dueFrom: Date; dueUntil: Date; now: Date };

/** Names, prices and the address are copied, so that later changes in the shop never change an order (BR-16). */
async function writeOrder(tx: Db, input: PlaceOrderInput, quote: Quote, { now, ...details }: Details): Promise<Placed> {
  const { key, contact, to, locale, payment, when } = input;
  const isCard = payment === 'CARD';
  const status = isCard ? 'AWAITING_PAYMENT' : 'NEW';
  const { id, number, token } = await tx.order.create({
    data: {
      ...details,
      token: randomBytes(16).toString('base64url'),
      idempotencyKey: key,
      status,
      locale,
      contactName: contact.name,
      contactEmail: contact.email,
      contactPhone: contact.phone,
      ...('branchId' in to
        ? { branchId: to.branchId }
        : {
            recipientName: contact.recipient?.name,
            recipientPhone: contact.recipient?.phone,
            emirate: to.emirate,
            area: to.area,
            addressLine: to.line,
            driverNote: to.note,
          }),
      windowId: when.windowId,
      subtotalFils: quote.subtotalFils,
      discountCode: quote.code?.code,
      discountFils: quote.discountFils,
      deliveryFeeFils: quote.deliveryFeeFils,
      totalFils: quote.totalFils,
      vatRateBps: quote.vatRateBps,
      vatFils: quote.vatFils,
      paymentMethod: payment,
      paymentExpiresAt: isCard ? new Date(now.getTime() + PAYMENT_MINUTES * 60_000) : null,
      placedAt: now,
      items: { create: quote.lines.map(itemOf) },
      events: { create: { type: 'STATUS', by: 'CUSTOMER', toStatus: status, createdAt: now } },
    },
  });
  return { orderId: id, number, token, isOld: false };
}

const itemOf = ({
  productId,
  name,
  photo,
  quantity,
  inscription,
  extras,
  extraNames,
  ...line
}: Quote['lines'][number]) => ({
  productId,
  nameEn: name.en,
  nameAr: name.ar,
  imageKey: photo?.key,
  unitPriceFils: line.unitFils - extraNames.reduce((sum, { priceFils }) => sum + priceFils, 0),
  quantity,
  inscription,
  lineTotalFils: line.lineFils,
  extras: {
    create: extraNames.map((extra) => ({
      extraId: extra.extraId,
      nameEn: extra.name.en,
      nameAr: extra.name.ar,
      unitPriceFils: extra.priceFils,
      text: extras.find(({ extraId }) => extraId === extra.extraId)?.text,
    })),
  },
});
