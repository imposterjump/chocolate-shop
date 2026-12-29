import { latinDigits } from './digits';

// Money is whole fils everywhere, 1 AED = 100 fils. Only this file and the Price component turn it into dirhams.

/** 16500 is "165", 21275 is "212.75", what is taken off has a minus. */
export function showMoney(fils: number): string {
  if (fils < 0) return `−${showMoney(-fils)}`;
  const dirhams = Math.trunc(fils / 100).toLocaleString('en-US');
  const rest = fils % 100;
  return rest === 0 ? dirhams : `${dirhams}.${String(rest).padStart(2, '0')}`;
}

/** 16500 is "165.00", the way machines read a price. */
export const exactMoney = (fils: number) => (fils / 100).toFixed(2);

/** Reads a typed price. Strict about thousands marks, because "165,50" must not become 16,550 dirhams. */
export function readMoney(text: string): number | null {
  const typed = latinDigits(text.replaceAll('\u066c', ',')).trim(); // the Arabic mark counts as a comma, so it is checked too
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(typed);
  if (!match) return null;
  const [, dirhams = '', rest = ''] = match;
  return Number(dirhams.replaceAll(',', '') + rest.padEnd(2, '0'));
}

/** One line of a cart: the box and what goes along with it, as often as it was chosen. */
export const lineFils = (priceFils: number, extras: { priceFils: number }[], quantity: number) =>
  quantity * extras.reduce((sum, extra) => sum + extra.priceFils, priceFils);

/** Prices are multiples of 25 fils, the smallest coin (BR-01). */
export const isCoin = (fils: number) => fils % 25 === 0;
