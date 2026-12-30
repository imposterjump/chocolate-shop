import 'server-only';
import { latinDigits } from '@/lib/digits';

/** One thing that has to be found. If it has only digits, also as a number and as a phone are kept, otherwise as it is. */
type Sought = { text: string; digits: string; phone: string };

/** Digits may be Arabic ones. A phone is kept as +971501234567 and typed as 050…, 971 50… or 0097150…. */
function read(typed: string): Sought {
  const text = typed.replace(/[\\%_]/g, '\\$&'); // these mean something to the database
  const digits = latinDigits(typed).replace(/[\s()+\p{Pd}\p{Cf}]/gu, '');
  if (!/^\d+$/.test(digits)) return { text, digits: text, phone: text };
  return { text, digits, phone: digits.replace(/^(00971|971|0)(?=\d)/, '+971') };
}

/**
 * What somebody typed into a search: one number or phone, also with spaces in it, or words. Each of them has to be found, in
 * any order. A phone can also be its last digits only, and then a 0 is a 0: so look for `digits` and for `phone`.
 */
export function readSearch(q: string): Sought[] {
  const whole = read(q);
  if (/^\d+$/.test(whole.digits)) return [whole];
  return q.split(/\s+/).filter(Boolean).slice(0, 8).map(read);
}
