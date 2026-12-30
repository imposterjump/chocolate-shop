import 'server-only';
import { z } from 'zod';
import type { Extra, Prisma } from '@/generated/prisma/client';
import { Allergen } from '@/generated/prisma/enums';
import { cleanCode } from '@/lib/code';
import { CARD_TEXT_MAX, MAX_LINES, MAX_QUANTITY } from '@/lib/limits';
import { lineFils } from '@/lib/money';
import { plaqueText } from '@/lib/plaque';
import { text } from '@/lib/text';
import type { CartLine, Problem, Quote, QuoteLine } from '@/lib/types';
import type { Db } from '../db';
import { cover } from '../queries/shop';
import { checkCode } from '../rules/codes';
import { calculateTotals } from '../rules/totals';
import { itemId } from './items';

const Line = z.object({
  id: itemId,
  productId: itemId,
  quantity: z.int().min(1).max(MAX_QUANTITY),
  // The limit is for what is sent. `plaqueText` counts what one sees
  inscription: text(200)
    .transform((typed) => plaqueText(typed).trim() || undefined)
    .optional(),
  extras: z.array(z.object({ extraId: itemId, text: text(CARD_TEXT_MAX).optional() })).max(20),
  seenFils: z.int().min(0).optional(),
});

/** What a browser has kept as its cart. That can be anything: a broken line is left out, the others stay. */
export const CartLines = z
  .array(Line.nullable().catch(null))
  .max(MAX_LINES)
  .transform((lines) => lines.filter((line) => line !== null));

type Who = { customerId?: string; phone?: string; email?: string };
type Context = Who & { isPickup: boolean; code?: string; now: Date };

/**
 * What a cart costs now, and what of it cannot be bought any more. The cart and the checkout show this and nothing else,
 * and an order is only placed for exactly this. A problem is reported, never thrown.
 */
export async function quoteCart(
  db: Db,
  cart: CartLine[],
  { isPickup, code: typed, now, ...who }: Context,
): Promise<Quote> {
  const settings = await db.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
  const items = await db.product.findMany({
    where: { id: { in: cart.map(({ productId }) => productId) } },
    include: { images: cover },
  });
  const extras = await db.extra.findMany({ orderBy: { position: 'asc' } });

  // Two lines may hold the same item, so its stock is handed out in the order of the cart
  const left = new Map(items.map(({ id, stock }) => [id, stock]));
  const quoted = cart.flatMap((line) => {
    const item = items.find(({ id }) => id === line.productId);
    if (!item) return []; // an id nobody knows
    const there = left.get(item.id) ?? 0;
    left.set(item.id, Math.max(0, there - line.quantity));
    return [quoteLine(line, item, extras, there)];
  });
  const lines = quoted.map(({ line }) => line);

  const subtotalFils = lines.reduce((sum, { lineFils }) => sum + lineFils, 0);
  const code = typed === undefined ? null : await loadCode(db, typed, who, { subtotalFils, now });
  const vatRateBps = settings.trn ? settings.vatRateBps : 0;
  const totalsFor = (deliveryFeeFils: number) =>
    calculateTotals({
      lines: lines.filter(({ left }) => left > 0),
      code: code?.counts,
      deliveryFeeFils,
      freeDeliveryFromItems: settings.freeDeliveryFromItems,
      vatRateBps,
    });
  const delivered = totalsFor(settings.deliveryFeeFils);
  return {
    ...(isPickup ? totalsFor(0) : delivered),
    lines,
    problems: quoted.flatMap(({ problems }) => problems),
    code: code && { code: code.code, failure: code.failure },
    paused: !settings.acceptingOrders,
    vatRateBps,
    // Nothing that can be bought: no delivery, but it is not free either
    feeIfDeliveredFils: delivered.itemCount > 0 ? delivered.deliveryFeeFils : settings.deliveryFeeFils,
    allergens: Object.values(Allergen).filter((one) => items.some(({ allergens }) => allergens.includes(one))),
  };
}

type Item = Prisma.ProductGetPayload<{ include: { images: typeof cover } }>;

/** One line with its names and prices. What cannot be bought at all costs nothing and does not count as an item. */
function quoteLine(line: CartLine, item: Item, allExtras: Extra[], there: number) {
  const isInShop = item.isVisible && !item.archivedAt;
  const left = isInShop ? there : 0;
  const extras = allExtras.filter(({ id }) => line.extras.some(({ extraId }) => extraId === id));
  const gone = extras.filter(({ isAvailable }) => !isAvailable);
  const withAll = lineFils(item.priceFils, extras, 1);
  const unitFils = withAll - lineFils(0, gone, 1);

  const problems: Problem[] = [];
  if (!isInShop) problems.push({ lineId: line.id, code: 'NOT_AVAILABLE' });
  else {
    if (left < line.quantity) problems.push({ lineId: line.id, code: 'OUT_OF_STOCK', left });
    for (const { id } of gone) problems.push({ lineId: line.id, code: 'NOT_AVAILABLE', extraId: id });
    // That it costs less without the extra that is gone is said already
    const { seenFils: wasFils = unitFils } = line;
    if (wasFils !== withAll && wasFils !== unitFils) {
      problems.push({ lineId: line.id, code: 'PRICE_CHANGED', wasFils, nowFils: unitFils });
    }
  }

  const answer: QuoteLine = {
    ...line,
    inscription: item.hasPlaque ? line.inscription : undefined,
    extras: extras.map(({ id, promptEn }) => ({
      extraId: id,
      text: promptEn ? line.extras.find(({ extraId }) => extraId === id)?.text : undefined,
    })),
    slug: item.slug,
    name: { en: item.nameEn, ar: item.nameAr },
    photo: item.images[0] ?? null,
    ground: item.ground,
    extraNames: extras.map(({ id, nameEn, nameAr, priceFils }) => ({
      extraId: id,
      name: { en: nameEn, ar: nameAr },
      priceFils,
    })),
    unitFils,
    lineFils: left > 0 ? line.quantity * unitFils : 0,
    left: Math.min(left, MAX_QUANTITY), // how many there really are is nobody's business
  };
  return { line: answer, problems };
}

/** A code as somebody typed it, and whether it counts for this order. The order asks once more while it holds the row. */
export async function loadCode(db: Db, typed: string, who: Who, order: { subtotalFils: number; now: Date }) {
  const { customerId, phone, email } = who;
  const code = cleanCode(typed);
  const found = await db.discountCode.findUnique({ where: { code } });
  if (!found) return { code, failure: { code: 'CODE_UNKNOWN' as const } };

  const uses = { discountCodeId: found.id, status: { not: 'CANCELLED' } } as const;
  // Somebody without an account is known by the mobile or the email. An empty list finds nobody
  const samePerson = [
    ...(customerId ? [{ customerId }] : []),
    ...(phone ? [{ contactPhone: phone }] : []),
    ...(email ? [{ customer: { email } }] : []),
  ];
  const used = await db.order.count({ where: uses });
  const usedByCustomer = await db.order.count({ where: { ...uses, OR: samePerson } });
  const isAssigned = customerId
    ? (await db.customerCode.count({ where: { customerId, discountCodeId: found.id } })) > 0
    : false;
  const failure = checkCode(found, { ...order, used, usedByCustomer, isAssigned });
  return failure ? { code, failure } : { code, counts: found };
}
