import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import type { Cart } from '@/lib/cart';
import { nameIn } from '@/lib/item';
import { newKey } from '@/lib/key';
import { listWords } from '@/lib/words';
import type { Db } from '../db';
import { quoteCart } from './quote';

type Again = Pick<Cart, 'lines' | 'last'> & {
  /** What is not there any more, in words. Empty: everything is */
  gone: string;
};

/**
 * The boxes of an earlier order as lines for the cart, with every word that was typed and today's prices (FR-HOM-08,
 * FR-ACC-02). What is sold out is left out and named, and so are an extra and a name in chocolate that are not offered now.
 */
export async function orderAgain(
  db: Db,
  where: Prisma.OrderWhereInput,
  locale: Locale,
  now: Date,
): Promise<Again | null> {
  const order = await db.order.findFirst({
    where,
    include: { items: { orderBy: { id: 'asc' }, include: { extras: true, product: { select: { hasPlaque: true } } } } },
  });
  if (!order) return null;
  const asked = order.items.map((item) => ({
    item,
    line: {
      id: newKey(),
      productId: item.productId ?? '',
      quantity: item.quantity,
      inscription: item.inscription ?? undefined,
      extras: item.extras.map(({ extraId, text }) => ({ extraId: extraId ?? '', text: text ?? undefined })),
    },
  }));
  const quote = await quoteCart(
    db,
    asked.map(({ line }) => line),
    { isPickup: false, now },
  );
  const lines: Again['lines'] = [];
  const gone: string[] = [];
  let last: Again['last'];
  for (const { item, line } of asked) {
    const now = quote.lines.find(({ id }) => id === line.id);
    if (!now || now.left === 0) {
      gone.push(nameIn(locale, item, ''));
      continue;
    }
    const isOffered = (extraId: string | null) =>
      now.extras.some((extra) => extra.extraId === extraId) &&
      !quote.problems.some(
        (problem) => 'extraId' in problem && problem.lineId === line.id && problem.extraId === extraId,
      );
    gone.push(...item.extras.filter(({ extraId }) => !isOffered(extraId)).map((extra) => nameIn(locale, extra, '')));
    if (item.inscription && !now.inscription) gone.push(`“${item.inscription}”`);
    const { id, productId, quantity, inscription, unitFils, slug, photo, ground } = now;
    lines.push({
      id,
      productId,
      quantity,
      inscription,
      extras: now.extras.filter(({ extraId }) => isOffered(extraId)),
      seenFils: unitFils,
    });
    last ??= { slug, photo, ground, hasPlaque: item.product?.hasPlaque ?? false };
  }
  return { lines, last, gone: listWords([...new Set(gone)], locale) };
}
