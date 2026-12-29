import { describe, expect, test } from 'vitest';
import { cleanCode } from '@/lib/code';
import { atDubai } from '@/lib/dates';
import { type CodeFacts, checkCode } from '@/server/rules/codes';

const NOW = atDubai('2026-12-28', 14 * 60);
const FREE: CodeFacts = {
  isActive: true,
  startsAt: null,
  endsAt: null,
  assignedOnly: false,
  usageLimit: null,
  perCustomerLimit: 1,
  minSubtotalFils: 0,
};
type Order = Parameters<typeof checkCode>[1];
const check = (code: Partial<CodeFacts>, order: Partial<Order> = {}) =>
  checkCode(
    { ...FREE, ...code },
    { subtotalFils: 16_500, used: 0, usedByCustomer: 0, isAssigned: false, now: NOW, ...order },
  );

describe('why a code does not count (FR-DSC-03)', () => {
  test('nothing against it', () => {
    expect(check({})).toBeNull();
    expect(
      check({ usageLimit: 5, minSubtotalFils: 16_500, assignedOnly: true }, { used: 4, isAssigned: true }),
    ).toBeNull();
  });

  test('switched off is the same as unknown', () => {
    expect(check({ isActive: false })).toEqual({ code: 'CODE_UNKNOWN' });
  });

  test('not yet, and no longer: with the day in Dubai', () => {
    const startsAt = atDubai('2026-12-29', 0);
    expect(check({ startsAt })).toEqual({ code: 'CODE_NOT_STARTED', details: { date: '2026-12-29' } });
    expect(check({ startsAt }, { now: startsAt })).toBeNull();
    const endsAt = new Date(atDubai('2026-12-28', 24 * 60).getTime() - 1); // the last moment of the 28th
    expect(check({ endsAt })).toBeNull();
    expect(check({ endsAt }, { now: endsAt })).toBeNull();
    expect(check({ endsAt }, { now: atDubai('2026-12-29', 0) })).toEqual({
      code: 'CODE_EXPIRED',
      details: { date: '2026-12-28' },
    });
  });

  test('belongs to somebody else', () => {
    expect(check({ assignedOnly: true })).toEqual({ code: 'CODE_NOT_YOURS' });
  });

  test('used up, by all or by this customer', () => {
    expect(check({ usageLimit: 5 }, { used: 5 })).toEqual({ code: 'CODE_LIMIT' });
    expect(check({ usageLimit: 0 })).toEqual({ code: 'CODE_LIMIT' });
    expect(check({}, { usedByCustomer: 1 })).toEqual({ code: 'CODE_USED' });
    expect(check({ perCustomerLimit: 2 }, { usedByCustomer: 1 })).toBeNull();
  });

  test('the order is too small, and by how much', () => {
    expect(check({ minSubtotalFils: 20_000 })).toEqual({
      code: 'CODE_MIN_SUBTOTAL',
      details: { minFils: 20_000, missingFils: 3500 },
    });
  });

  test('of several reasons the first one counts', () => {
    const all = {
      isActive: false,
      startsAt: atDubai('2026-12-29', 0),
      endsAt: atDubai('2026-12-27', 0),
      assignedOnly: true,
      usageLimit: 0,
      minSubtotalFils: 99_000,
    };
    const reasons: (string | undefined)[] = [];
    const without: Partial<CodeFacts>[] = [
      {},
      { isActive: true },
      { startsAt: null },
      { endsAt: null },
      { assignedOnly: false },
      { usageLimit: null },
      { perCustomerLimit: 9 },
      { minSubtotalFils: 0 },
    ];
    let code: Partial<CodeFacts> = all;
    for (const change of without) {
      code = { ...code, ...change };
      reasons.push(check(code, { usedByCustomer: 1 })?.code);
    }
    expect(reasons).toEqual([
      'CODE_UNKNOWN',
      'CODE_NOT_STARTED',
      'CODE_EXPIRED',
      'CODE_NOT_YOURS',
      'CODE_LIMIT',
      'CODE_USED',
      'CODE_MIN_SUBTOTAL',
      undefined,
    ]);
  });
});

test.each([
  ['welcome10', 'WELCOME10'],
  [' Welcome 10 ', 'WELCOME10'],
  ['WELCOME١٠', 'WELCOME10'],
  ['\u200fWELCOME10\u200e', 'WELCOME10'], // copied from a message in Arabic
  ['', ''],
])('a typed code: "%s"', (typed, code) => expect(cleanCode(typed)).toBe(code));
