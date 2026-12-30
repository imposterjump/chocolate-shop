import { describe, expect, test } from 'vitest';
import { readWhere, SORTS, sayWhere, turn, usualSort } from '@/lib/order-desk';

const client = '0199f0a4-5b7c-7d1e-8f00-000000000001';
const branch = '0199f0a4-5b7c-7d1e-8f00-000000000002';
const read = (address: string) => readWhere(Object.fromEntries(new URLSearchParams(address)));

test.each([
  '',
  '?tab=new',
  '?q=omar+khalil&tab=done&date=placed-30&place=DUBAI&sort=-total&page=3',
  `?client=${client}&date=due-7&place=${branch}&sort=delivered`,
  '?q=omar&sort=next',
])('an address that is read and said again stays the same: "%s"', (address) => {
  expect(sayWhere(read(address))).toBe(address);
});

test.each([
  ['?tab=gone&date=someday&place=a+b&sort=price&client=%27', ''],
  ['?tab=toString&date=constructor&sort=__proto__', ''],
  ['?page=0', ''],
  ['?page=-2', ''],
  ['?page=1.5', ''],
  ['?page=100000', ''],
  ['?page=NaN&q=++', ''],
  [`?q=${'a'.repeat(500)}`, `?q=${'a'.repeat(100)}`],
  // Invisible: they come along when a name or an email is copied from an Arabic sentence, or from one of ours
  ['?q=%E2%80%8Fomar%40example.com', '?q=omar%40example.com'],
  ['?q=%E2%81%A8Omar+Khalil%E2%81%A9', '?q=Omar+Khalil'],
])('what makes no sense is the beginning: "%s"', (address, is) => {
  expect(sayWhere(read(address))).toBe(is);
});

test('a name twice in an address does not break it', () => {
  expect(sayWhere(readWhere({ q: ['a', 'b'], tab: ['new'], sort: ['total'], date: ['due-7'], page: ['2', '3'] }))).toBe(
    '',
  );
});

test('whoever types looks among all, not only in the orders of one client', () => {
  expect(sayWhere(read(`?client=${client}&q=omar`))).toBe('?q=omar');
});

describe('the usual order', () => {
  test('what is next, but the newest first for whoever looks for somebody', () => {
    expect(usualSort({ q: '' })).toBe('next');
    expect(usualSort({ q: 'omar' })).toBe('placed');
    expect(usualSort({ q: '', client })).toBe('placed');
  });

  test('does not stand in the address', () => {
    expect(sayWhere(read('?sort=next'))).toBe('');
    expect(sayWhere(read('?q=omar&sort=placed'))).toBe('?q=omar');
    expect(sayWhere(read('?sort=placed'))).toBe('?sort=placed');
  });
});

test.each([
  ['', ['total', '-total', undefined]],
  ['?q=omar', ['total', '-total', undefined]],
  ['?tab=done&sort=due', ['total', '-total', undefined]],
])('a heading sorts, turns round, and leads back: "%s"', (address, steps) => {
  let where = read(address);
  for (const step of steps) {
    where = { ...where, sort: turn('total', where) };
    expect(where.sort).toBe(step);
  }
});

test('the heading that sorts already turns round at once', () => {
  expect(turn('placed', read('?q=omar'))).toBe('-placed');
  expect(turn('placed', read('?q=omar&sort=-placed'))).toBeUndefined();
});

test('every way to sort can stand in an address', () => {
  expect(SORTS).toHaveLength(9);
  for (const sort of SORTS.filter((one) => one !== 'next')) expect(read(`?sort=${sort}`).sort).toBe(sort);
});
