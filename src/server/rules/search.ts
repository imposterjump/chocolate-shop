import 'server-only';
import { latinDigits } from '@/lib/digits';

/** Arabic letters that are typed for one another: سارة is also ساره, منى also مني. The last two are Persian */
const SAME: Record<string, string> = { ٱ: 'ا', ة: 'ه', ى: 'ي', ی: 'ي', ک: 'ك' };

/**
 * One spelling for a name that is typed in many ways: أحمد and احمد, José and jose. The database has the same function, and
 * fills the column `search` with it. Whoever changes one changes both.
 */
export const fold = (text: string) =>
  latinDigits(text.normalize('NFKD').toLowerCase())
    .replace(/[\u0300-\u036f\u0640\u064b-\u0655]/g, '')
    .replace(/[ٱةىیک]/g, (letter) => SAME[letter] ?? letter);

/** One thing in all the ways in which it can stand there. A phone is kept as +971501234567, and typed as 050… or 0097150… */
function read(typed: string) {
  const text = fold(typed);
  const digits = text.replace(/[\s()+\p{Pd}\p{Cf}]/gu, '');
  // The last digits of a phone are enough, and then a 0 is a 0
  if (/^\d+$/.test(digits)) return [digits, digits.replace(/^(00971|971|0)(?=\d)/, '+971')];
  return [text.replace(/[\\%_]/g, '\\$&')]; // these mean something to the database
}

/**
 * What somebody typed into a search: one number or phone, also with spaces in it, or words. Each of them has to be found, in
 * any order, in one of its ways.
 */
export function readSearch(q: string) {
  const whole = read(q);
  if (whole.length > 1) return [whole];
  return q.split(/\s+/).filter(Boolean).slice(0, 8).map(read);
}
