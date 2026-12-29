import { latinDigits } from './digits';

/** The stored form of a typed phone number, such as +971501234567, or null when it cannot be one. */
export function readPhone(text: string): string | null {
  // \p{Pd} are all dashes, \p{Cf} the invisible direction marks that come along when a number is copied from WhatsApp
  const typed = latinDigits(text)
    .replace('(0)', '') // "+44 (0)7911 123456": the zero is only for calls inside the country
    .replace(/[\s()\p{Pd}\p{Cf}]/gu, '');

  const mobile = /^(?:(?:\+|00)?971)?0?(5\d{8})$/.exec(typed)?.[1];
  if (mobile) return `+971${mobile}`;

  // Other numbers need their country code. A UAE number that comes this far is a landline, or it is wrong:
  // a mobile with too many or too few digits, a zero too many, a landline that is too short.
  const other = /^(?:\+|00)(?!971(?:[05]|\d{0,7}$))([1-9]\d{7,14})$/.exec(typed)?.[1];
  return other ? `+${other}` : null;
}

/** The driver needs one of these (BR-14). */
export const isUaeMobile = (phone: string) => /^\+9715\d{8}$/.test(phone);

export const showPhone = (phone: string) => phone.replace(/^\+971(5\d|\d)(\d{3})(\d{4})$/, '+971 $1 $2 $3');
