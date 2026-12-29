import type { Prisma } from '@/generated/prisma/client';
import { atDubai } from '@/lib/dates';
import { newKey } from '@/lib/key';
import type { CartLine, PlaceOrderInput } from '@/lib/types';
import { db } from '@/server/db';
import { placeOrder } from '@/server/services/orders';
import { quoteCart } from '@/server/services/quote';
import { haveSettings } from './settings';

// What the tests about ordering share. Each of them begins with an empty shop

export const NOW = new Date('2026-12-28T10:00:00Z'); // 2 pm in Dubai
const texts = { nameEn: 'Al Quoz', nameAr: 'القوز', addressEn: 'Street 12', addressAr: 'شارع 12' };

/**
 * 30 dirhams for a delivery, free from 4 items, with a tax number, and a ribbon at 10 and a card at 8. Orders come from
 * 10 am to 1 pm and from 4 to 7 pm, in Dubai and Sharjah, or wait at the branch "quoz".
 */
export async function givenShop(settings: Prisma.StoreSettingsUpdateInput = {}) {
  await db.order.deleteMany();
  await db.product.deleteMany();
  await db.extra.deleteMany();
  await db.discountCode.deleteMany();
  await db.customer.deleteMany();
  await db.branch.deleteMany();
  await db.timeWindow.deleteMany();
  await haveSettings();
  await db.storeSettings.update({
    where: { id: 1 },
    data: {
      trn: '100000000000003',
      vatRateBps: 500,
      acceptingOrders: true,
      emirates: ['DUBAI', 'SHARJAH'],
      deliveryFeeFils: 3000,
      freeDeliveryFromItems: 4,
      deliveryHoursAhead: 24,
      pickupHoursAhead: 24,
      closedDays: [],
      ...settings,
    },
  });
  await db.branch.create({ data: { id: 'quoz', position: 0, ...texts } });
  await db.timeWindow.createMany({
    data: [
      { id: 'morning', startMinute: 600, endMinute: 780 },
      { id: 'afternoon', startMinute: 960, endMinute: 1140 },
    ],
  });
  const ribbon = await db.extra.create({ data: { nameEn: 'Gift ribbon', nameAr: 'شريط هدية', priceFils: 1000 } });
  const card = await db.extra.create({
    data: { nameEn: 'Card', nameAr: 'بطاقة', priceFils: 800, position: 1, promptEn: 'What?', promptAr: 'ماذا؟' },
  });
  return { ribbon: ribbon.id, card: card.id };
}

/** The shop as every other test expects it. */
export async function closeShop() {
  await givenShop({ trn: null });
  await db.extra.deleteMany();
  await db.branch.deleteMany();
  await db.timeWindow.deleteMany();
}

export const givenItem = (dirhams: number, more: Partial<Prisma.ProductUncheckedCreateInput> = {}) => {
  const slug = newKey();
  const texts = { nameEn: slug, nameAr: slug, descriptionEn: '', descriptionAr: '' };
  return db.product.create({
    data: { ...texts, slug, priceFils: dirhams * 100, stock: 10, isVisible: true, hasPlaque: true, ...more },
  });
};

export const givenCode = (code: string, more: Partial<Prisma.DiscountCodeUncheckedCreateInput> = {}) =>
  db.discountCode.create({ data: { code, type: 'PERCENT', value: 10, ...more } });

export const line = (item: { id: string }, quantity = 1, more: Partial<CartLine> = {}): CartLine => ({
  id: newKey(),
  productId: item.id,
  quantity,
  extras: [],
  ...more,
});

export const SARA = { name: 'Sara', email: 'sara@example.com', phone: '+971501234567' };
export const HOME = { emirate: 'DUBAI', area: 'Al Safa', line: 'Street 12, Villa 3' } as const;
export const PICKUP = { branchId: 'quoz' };
const AFTERNOON = { day: '2026-12-29', windowId: 'afternoon' };
const START = { morning: 600, afternoon: 960 } as Record<string, number>;

/** What the checkout sends for this cart: Sara, at home, tomorrow afternoon, in cash. It has seen the right total. */
export async function orderInput(lines: CartLine[], more: Partial<PlaceOrderInput> = {}): Promise<PlaceOrderInput> {
  const { when = AFTERNOON, to = HOME, contact = SARA, code } = more;
  const who = { phone: contact.phone, email: contact.email };
  const { totalFils } = await quoteCart(db, lines, { isPickup: 'branchId' in to, code, now: NOW, ...who });
  const start = START[when.windowId] ?? 0;
  const timeSeen = { from: atDubai(when.day, start), until: atDubai(when.day, start + 180) };
  const rest = { payment: 'CASH', locale: 'en' } as const;
  return { key: newKey(), lines, totalSeenFils: totalFils, when, timeSeen, to, contact, ...rest, ...more };
}

/** An order that was placed like any other, with everything that stands in the database. */
export async function givenOrder(lines: CartLine[], more: Partial<PlaceOrderInput> = {}) {
  const answer = await placeOrder(db, await orderInput(lines, more), { now: NOW });
  if (!answer.ok) throw new Error(`refused: ${JSON.stringify(answer.error)}`);
  return readOrder(answer.data.orderId);
}
export const readOrder = (id: string) =>
  db.order.findUniqueOrThrow({
    where: { id },
    include: { items: true, events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
  });

/** The shop in which something happens once, after the checks and before the locks, because somebody else is faster. */
export function late(happens: () => Promise<unknown>) {
  let isOver = false;
  return new Proxy(db, {
    get: (target, name) => {
      if (name !== '$transaction' || isOver) return Reflect.get(target, name);
      return async (...args: Parameters<typeof db.$transaction>) => {
        isOver = true;
        await happens();
        return target.$transaction(...args);
      };
    },
  });
}
