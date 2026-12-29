import 'server-only';
import { latinDigits } from '@/lib/digits';

/**
 * What somebody typed into a search: a phone, or words. Digits may be Arabic ones. A phone is kept as +971501234567 and
 * typed as 050…, 971 50… or 0097150…. Or only its last digits, and then a 0 is a 0: so look for both.
 */
export function readSearch(q: string): { digits: string; phone: string } | { words: string } {
  const digits = latinDigits(q).replace(/[\s()+\p{Pd}\p{Cf}]/gu, '');
  if (/^\d+$/.test(digits)) return { digits, phone: digits.replace(/^(00971|971|0)(?=\d)/, '+971') };
  return { words: q.replace(/[\\%_]/g, '\\$&') }; // they mean something to the database
}
