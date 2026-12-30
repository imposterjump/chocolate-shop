import { expect, test } from 'vitest';
import { fold, readSearch } from '@/server/rules/search';

test.each([
  ['سارة أحمد', 'ساره احمد'],
  ['آمنة إسراء', 'امنه اسراء'],
  ['ٱلصفا', 'الصفا'],
  ['منى رائد', 'مني رايد'],
  ['فؤاد', 'فواد'],
  ['مُحَمّد', 'محمد'],
  ['عـمـر', 'عمر'],
  ['\u0627\u0654\u062d\u0645\u062f', 'أحمد'], // the same letter, sent as two
  ['علی کریم', 'علي كريم'], // from a Persian keyboard
  ['José MÜLLER', 'jose muller'],
  ['İbrahim', 'ibrahim'],
  ['فيلا ١٢ ۱۲', 'فيلا 12 12'],
])('"%s" and "%s" are one', (one, other) => {
  expect(fold(one)).toBe(fold(other));
});

test('other names stay other names', () => {
  const names = ['علي', 'علا', 'عمر', 'عمرو', 'هناء', 'هنا', 'sara', 'sarah'];
  expect(new Set(names.map(fold)).size).toBe(names.length);
});

test('one number in the two ways in which it can stand there, words each on their own', () => {
  expect(readSearch('٠٥٠ ١٢٣')).toEqual([['050123', '+97150123']]);
  expect(readSearch('00971-50')).toEqual([['0097150', '+97150']]);
  expect(readSearch('0')).toEqual([['0', '0']]);
  expect(readSearch('  Sara   050 ')).toEqual([['sara'], ['050', '+97150']]);
});

test('what means something to the database is only what it is, however it is typed', () => {
  expect(readSearch('%_\\')).toEqual([['\\%\\_\\\\']]);
  expect(readSearch('％＿')).toEqual([['\\%\\_']]);
});
