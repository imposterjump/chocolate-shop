import { expect, test } from 'vitest';
import { correct } from '@/server/rules/stock';

const after = (there: number, seen: number, wanted: number) => {
  const { stock, sold } = correct(there, { seen, wanted });
  return [stock, sold];
};

test('only the difference counts, and it says how many were sold meanwhile', () => {
  expect(after(10, 10, 30)).toEqual([30, 0]);
  expect(after(8, 10, 30)).toEqual([28, 2]);
  expect(after(2, 5, 0)).toEqual([0, 3]); // never below nothing
  expect(after(12, 10, 30)).toEqual([32, 0]); // two came back with a cancelled order
  expect(after(9000, 6000, 9000)).toEqual([9999, 0]); // somebody else has added as many: never above what one can type
  expect(after(8, 10, 10)).toEqual([8, 0]); // nobody typed another number
});
