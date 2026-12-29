import { latinDigits } from './digits';
import { PRICE_MAX, STOCK_MAX } from './limits';
import { isCoin, readMoney } from './money';

const NEEDED = ['nameEn', 'nameAr', 'descriptionEn', 'descriptionAr', 'priceFils'] as const;
type Needed = (typeof NEEDED)[number];

/** What a chocolate still needs before it can be shown in the shop (BR-28). */
export const missingIn = (item: Record<Needed, string | number>): Needed[] =>
  NEEDED.filter((field) => ['', '0'].includes(String(item[field]).trim()));

/** A price that somebody typed. Null if the shop cannot have it (BR-01). */
export function readPrice(typed: string) {
  const fils = readMoney(typed);
  return fils !== null && fils <= PRICE_MAX && isCoin(fils) ? fils : null;
}

/** A whole number that somebody typed. Null if it is none, or outside of the limits. */
export function readCount(typed: string, min = 0, max = STOCK_MAX) {
  const digits = latinDigits(typed).trim();
  const count = /^\d{1,9}$/.test(digits) ? Number(digits) : Number.NaN;
  return count >= min && count <= max ? count : null;
}
