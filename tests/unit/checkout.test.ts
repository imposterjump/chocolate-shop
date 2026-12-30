import { expect, test, vi } from 'vitest';
import type { Emirate } from '@/generated/prisma/enums';
import type { Draft } from '@/lib/checkout';
import { EMPTY, keepDraft, readDraft, shownOf } from '@/lib/checkout';
import { Details, detailsOf, missingIn } from '@/lib/order-schema';
import { nextDays, timeOf, timeOn, whyNot } from '@/lib/times';
import type { Times } from '@/lib/types';

const SARA: Draft = {
  ...EMPTY,
  emirate: 'DUBAI',
  area: 'Al Safa',
  line: 'Street 12, Villa 3',
  name: 'Sara Ahmed',
  phone: '050 123 4567',
  email: 'sara@example.com',
};
const GIFT: Draft = { ...SARA, isForOther: true, otherName: 'Lina', otherPhone: '0551234567' };
const PICKUP: Draft = { ...SARA, isPickup: true, branchId: 'branch-1', area: '', line: '' };

test('everything is there: a delivery, a gift, a pickup', () => {
  for (const draft of [SARA, GIFT, PICKUP]) {
    expect(missingIn(draft)).toEqual({});
    expect(Details.safeParse(detailsOf(draft)).success).toBe(true);
  }
});

test('an address for emails is one address, whatever comes with it', () => {
  for (const email of ['a@b.example\nBcc: c@d.example', 'a@b.example\r\nSubject: x', 'a@b.example, c@d.example'])
    expect(Details.safeParse(detailsOf({ ...SARA, email })).success, email).toBe(false);
});

test('what stands on the page: what was chosen, as far as it is offered', () => {
  const all = { emirates: ['DUBAI', 'SHARJAH'] as Emirate[], branches: [{ id: 'one' }, { id: 'two' }], hasCard: true };
  const shown = (draft: Partial<Draft>, offer: Partial<typeof all> = {}) =>
    shownOf({ ...EMPTY, ...draft }, { ...all, ...offer });
  // The only one needs no choice, and nothing takes the place of what was chosen
  const one = { emirates: ['DUBAI'] as Emirate[], branches: [{ id: 'one' }] };
  expect(shown({ isPickup: true })).toMatchObject({ emirate: null, branchId: null });
  expect(shown({ isPickup: true }, one)).toMatchObject({ emirate: 'DUBAI', branchId: 'one' });
  const chosen: Partial<Draft> = { isPickup: true, emirate: 'SHARJAH', branchId: 'two' };
  expect(shown(chosen)).toMatchObject(chosen);
  expect(shown(chosen, one)).toMatchObject({ isPickup: true, emirate: null, branchId: null });
  expect(shown(chosen, { branches: [] })).toMatchObject({ isPickup: false, emirate: 'SHARJAH' });
  // Payment: whatever was chosen, without a gateway there is only cash
  expect(shown({}).payment).toBe('CASH');
  expect(shown({ isForOther: true }).payment).toBe('CARD');
  expect(shown({ isForOther: true, isPickup: true }).payment).toBe('CASH');
  expect(shown({ isForOther: true, payment: 'CASH' }).payment).toBe('CASH');
  expect(shown({ payment: 'CARD' }, { hasCard: false }).payment).toBe('CASH');
});

test('what the shop knows stands there, and what was typed before wins', () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
  const guest: Draft = { ...EMPTY, emirate: 'DUBAI' };
  const omar: Draft = { ...guest, name: 'Omar', phone: '0501234567', emirate: 'SHARJAH', area: 'Al Majaz', line: '1' };
  const open = (start: Draft, more: Partial<Draft> = {}): Draft => {
    const draft = { ...start, ...readDraft(), ...more };
    keepDraft(draft, start);
    return draft;
  };
  open(guest);
  expect(open(omar)).toEqual(omar); // nothing was answered before signing in
  expect(readDraft()).toEqual({});
  open(guest, { name: 'Lina' });
  expect(open(omar)).toEqual({ ...omar, name: 'Lina' });
  open(omar, { area: 'Al Khan' }); // never a new area with nothing, or with the emirate of another address
  expect(open(omar)).toEqual({ ...omar, name: 'Lina', area: 'Al Khan' });
  kept.clear();
  open(guest, { line: 'Street 12' });
  expect(open(omar)).toEqual({ ...omar, emirate: 'DUBAI', area: '', line: 'Street 12' });
  open(omar, { phone: '' }); // emptied by hand stays empty
  expect(open(omar).phone).toBe('');
  vi.unstubAllGlobals();
});

test('an empty form says what to do at each field that is shown, and at no other', () => {
  const empty: Draft = { ...EMPTY, emirate: 'DUBAI' };
  const buyer = { name: 'name', email: 'email' };
  expect(missingIn(empty)).toEqual({ ...buyer, area: 'area', line: 'line', phone: 'mobile' });
  expect(missingIn({ ...empty, isPickup: true })).toEqual({ ...buyer, branchId: 'branch', phone: 'phone' });
  expect(missingIn({ ...empty, isForOther: true })).toEqual({
    ...buyer,
    area: 'area',
    line: 'line',
    phone: 'phone',
    otherName: 'otherName',
    otherPhone: 'mobile',
  });
  expect(missingIn({ ...SARA, area: '   ', name: '\u0000 ' })).toEqual({ area: 'area', name: 'name' });
});

test('the driver needs a mobile of the Emirates. Whoever sends a gift or comes to the branch may be anywhere', () => {
  const abroad = { phone: '+44 7911 123456' };
  expect(missingIn({ ...SARA, ...abroad })).toEqual({ phone: 'mobile' });
  expect(missingIn({ ...GIFT, ...abroad })).toEqual({});
  expect(missingIn({ ...PICKUP, ...abroad })).toEqual({});
  expect(missingIn({ ...GIFT, otherPhone: abroad.phone })).toEqual({ otherPhone: 'mobile' });
  expect(missingIn({ ...GIFT, phone: '123' })).toEqual({ phone: 'phone' });
});

test('it is stored in one form, however it was typed', () => {
  // The email was copied from an Arabic message, with direction marks that nobody sees
  const email = ' \u200fSara@Example.COM\u200e ';
  const typed = { ...GIFT, phone: '+971 50 123 4567', email, name: ' Sara  ', note: ' ' };
  expect(Details.parse(detailsOf(typed))).toEqual({
    to: { emirate: 'DUBAI', area: 'Al Safa', line: 'Street 12, Villa 3', note: undefined },
    contact: {
      name: 'Sara',
      email: 'sara@example.com',
      phone: '+971501234567',
      recipient: { name: 'Lina', phone: '+971551234567' },
    },
  });
});

test('nothing else gets through: no address and branch at once, no recipient who is left out silently', () => {
  const { to, contact } = detailsOf(SARA);
  const passes = (details: unknown) => Details.safeParse(details).success;
  expect(passes({ to: { ...to, branchId: 'branch-1' }, contact })).toBe(false);
  expect(passes({ to: { ...to, emirate: 'PARIS' }, contact })).toBe(false);
  expect(passes({ to, contact: { ...contact, customerId: 'x' } })).toBe(false);
  expect(passes({ to, contact: { ...contact, recipient: { name: 'Lina', phone: '123' } } })).toBe(false);
  expect(passes({ to: { branchId: "x'; --" }, contact })).toBe(false);
});

const at = (day: string, hour: number) => new Date(`${day}T${hour}:00:00+04:00`);
const day = (day: string, reasons: ('FULL' | 'TOO_SOON' | undefined)[], closed = false): Times['days'][number] => ({
  day,
  closed,
  windows: reasons.map((reason, n) => ({ id: `w${n}`, from: at(day, 10 + 3 * n), until: at(day, 13 + 3 * n), reason })),
});
const TIMES: Times = {
  days: [
    day('2026-12-29', ['TOO_SOON', 'TOO_SOON', 'TOO_SOON']),
    day('2026-12-30', ['TOO_SOON', 'FULL', undefined]),
    day('2026-12-31', [undefined, undefined, undefined], true),
    day('2027-01-01', ['FULL', 'FULL', 'FULL']),
    day('2027-01-02', [undefined, 'FULL', undefined]),
  ],
  first: { day: '2026-12-30', windowId: 'w2', from: at('2026-12-30', 16), until: at('2026-12-30', 19) },
};

test('days: today is left out, and what cannot be chosen says why', () => {
  expect(TIMES.days.map(whyNot)).toEqual(['tooSoon', undefined, 'closed', 'full', undefined]);
  expect(nextDays(TIMES, 3).map(({ day }) => day)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  expect(whyNot(day('2026-12-29', ['TOO_SOON'], true))).toBe('tooSoon'); // it comes too early anyway
  expect(whyNot(day('2026-12-30', ['TOO_SOON', 'FULL']))).toBe('full');
});

test('another day keeps the time if it can be had there', () => {
  const last = TIMES.days[4] as Times['days'][number];
  expect(timeOn(last, { day: '2026-12-30', windowId: 'w2' })).toEqual({ day: '2027-01-02', windowId: 'w2' });
  expect(timeOn(last, { day: '2026-12-30', windowId: 'w1' })).toEqual({ day: '2027-01-02', windowId: 'w0' });
  expect(timeOn(day('2027-01-03', ['FULL']))).toBeNull();
});

test('a chosen time stays as long as it can be had, otherwise the earliest one stands there', () => {
  const chosen = { day: '2027-01-02', windowId: 'w2' };
  expect(timeOf(TIMES, chosen)).toMatchObject({ when: chosen, from: at('2027-01-02', 16), isGone: false });
  const first = { when: { day: '2026-12-30', windowId: 'w2' }, until: at('2026-12-30', 19) };
  expect(timeOf(TIMES, null)).toMatchObject({ ...first, isGone: false });
  for (const gone of [
    { day: '2027-01-02', windowId: 'w1' }, // full
    { day: '2026-12-31', windowId: 'w1' }, // closed
    { day: '2026-12-29', windowId: 'w2' }, // too soon by now
    { day: '2027-02-02', windowId: 'w2' },
    { day: '2027-01-02', windowId: 'removed' },
  ]) {
    expect(timeOf(TIMES, gone)).toMatchObject({ ...first, isGone: true });
  }
  expect(timeOf({ ...TIMES, first: null }, null)).toBeNull();
});
