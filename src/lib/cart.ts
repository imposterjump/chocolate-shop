import type { Ground } from '@/generated/prisma/enums';
import { MAX_LINES, MAX_QUANTITY } from './limits';
import type { PhotoInfo } from './photo';
import type { CartLine } from './types';

/** What waits in the browser: what was chosen, never what it costs. */
export type Cart = {
  lines: CartLine[];
  /** The chocolate that was added last. It stands on the stage of the cart */
  last?: { slug: string; photo: PhotoInfo | null; ground: Ground; hasPlaque: boolean };
  /** The token of the order that was placed from this cart (ARCHITECTURE 7.4, steps 7 to 9) */
  ordered?: string;
  /** What that order has taken. Whatever is added afterwards belongs to the next one */
  taken?: CartLine[];
};

export const EMPTY: Cart = { lines: [] };
const KEPT_FOR = 30 * 24 * 60 * 60_000;

/** The same box with the same wishes is the same line, whatever the order in which its extras were chosen. */
const wishesOf = ({ productId, inscription, extras }: CartLine) =>
  JSON.stringify([
    productId,
    inscription ?? '',
    extras.map(({ extraId, text }) => `${extraId} ${text ?? ''}`).toSorted(),
  ]);

/** Adds up with a line that is the same. Null: the cart is full. */
export function addLine(lines: CartLine[], line: CartLine): CartLine[] | null {
  const same = lines.find((one) => wishesOf(one) === wishesOf(line));
  if (same) return setQuantity(lines, same.id, same.quantity + line.quantity);
  return lines.length < MAX_LINES ? [...lines, line] : null;
}

export const setQuantity = (lines: CartLine[], id: string, quantity: number) =>
  lines.map((line) => (line.id === id ? { ...line, quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY) } : line));

export const removeLine = (lines: CartLine[], id: string) => lines.filter((line) => line.id !== id);

/** Changed on the page of its chocolate. If it is now the same as another line, the two become one, at its place. */
export function replaceLine(lines: CartLine[], line: CartLine): CartLine[] {
  const same = lines.find((one) => one.id !== line.id && wishesOf(one) === wishesOf(line));
  const quantity = Math.min(line.quantity + (same?.quantity ?? 0), MAX_QUANTITY);
  return lines.flatMap((one) => (one === same ? [] : one.id === line.id ? [{ ...line, quantity }] : [one]));
}

/** What stays when an order has arrived. */
export const linesLeft = ({ lines, taken = lines }: Cart) =>
  lines.flatMap((line) => {
    const quantity = line.quantity - (taken.find((one) => wishesOf(one) === wishesOf(line))?.quantity ?? 0);
    return quantity > 0 ? [{ ...line, quantity }] : [];
  });

/** How many boxes of one chocolate are in it, and the line without any wish. Only this one may shrink in the list. */
export function boxesOf(lines: CartLine[], productId: string) {
  const all = lines.filter((line) => line.productId === productId);
  return { count: countItems(all), plain: all.find(({ inscription, extras }) => !inscription && extras.length === 0) };
}

export const countItems = (lines: CartLine[]) => lines.reduce((sum, { quantity }) => sum + quantity, 0);

/** How it is stored. */
export const packCart = (cart: Cart, now: number) => JSON.stringify({ v: 1, at: now, ...cart });

/** Reads what was stored, maybe long ago or by an older version. What cannot be understood is left out. */
export function openCart(stored: string | null, now: number): Cart {
  try {
    const { v, at, lines, last, ordered, taken } = JSON.parse(stored ?? '');
    if (v !== 1 || !(now - at < KEPT_FOR) || !Array.isArray(lines)) return EMPTY;
    return {
      lines: lines.filter(isLine),
      last,
      ordered,
      taken: Array.isArray(taken) ? taken.filter(isLine) : undefined,
    };
  } catch {
    return EMPTY;
  }
}

function isLine(line: Partial<CartLine> | null): line is CartLine {
  const isText = (value: unknown) => value === undefined || typeof value === 'string';
  return (
    typeof line?.id === 'string' &&
    typeof line.productId === 'string' &&
    Number.isInteger(line.quantity) &&
    Number(line.quantity) >= 1 &&
    Number(line.quantity) <= MAX_QUANTITY &&
    isText(line.inscription) &&
    Array.isArray(line.extras) &&
    line.extras.every((extra) => typeof extra?.extraId === 'string' && isText(extra.text))
  );
}
