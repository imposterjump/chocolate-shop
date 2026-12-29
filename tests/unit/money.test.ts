import { expect, test } from 'vitest';
import { isCoin, lineFils, readMoney, showMoney } from '@/lib/money';

test.each([
  [16500, '165'],
  [21275, '212.75'],
  [5450, '54.50'],
  [16505, '165.05'],
  [123450, '1,234.50'],
  [100000000, '1,000,000'],
  [25, '0.25'],
  [0, '0'],
  [-2025, '−20.25'],
])('%i fils are shown as %s', (fils, text) => {
  expect(showMoney(fils)).toBe(text);
});

test.each([
  ['165', 16500],
  ['165.5', 16550],
  ['165.05', 16505],
  ['١٦٥٫٥', 16550],
  ['1,234', 123400],
  ['1,234,567.25', 123456725],
  ['١٬٢٣٤', 123400],
  [' 95 ', 9500],
  ['0', 0],
  ['1.15', 115], // 1.15 * 100 is 114.99999999999999
])('the typed price "%s" is %i fils', (text, fils) => {
  expect(readMoney(text)).toBe(fils);
});

test.each(['', ' ', 'abc', '-5', '1.999', '165,50', '١٦٥٬٥٠', '1,23', '12,3456', '1.', '.5', '1e3', '1 234'])(
  '"%s" is not a price',
  (text) => {
    expect(readMoney(text)).toBeNull();
  },
);

test.each([
  [16500, [], 1, 16500],
  [16500, [], 3, 49500],
  [16500, [1000], 1, 17500],
  [16500, [1000, 800], 2, 36600], // the ribbon and the card come with every box
  [13525, [25], 50, 677500],
  [16500, [0], 1, 16500], // an extra can be free
])('a box for %i fils with extras for %j, %i times, is %i fils', (price, extras, quantity, fils) => {
  const chosen = extras.map((priceFils) => ({ priceFils }));
  expect(lineFils(price, chosen, quantity)).toBe(fils);
});

test('prices are multiples of 25 fils (BR-01)', () => {
  expect([16525, 16510, 0, 1].map(isCoin)).toEqual([true, false, true, false]);
});
