import { expect, test } from 'vitest';
import { listWork, type ToPrepare } from '@/server/rules/prepare';

// The list of the kitchen: nothing is made twice, nothing is forgotten

const ROSE = { productId: 'rose', nameEn: 'The Rose Box', nameAr: 'علبة الورد' };
const EVENING = { productId: 'evening', nameEn: 'The Evening Box', nameAr: 'علبة المساء' };
const CARD = { extraId: 'card', nameEn: 'Card', nameAr: 'بطاقة' };
const plain = { inscription: null, extras: [] };

test('boxes and extras are counted across the orders, words stand one by one with their number', () => {
  const orders: ToPrepare[] = [
    { number: 7, items: [{ ...ROSE, quantity: 2, inscription: 'سارة', extras: [{ ...CARD, text: 'مبروك' }] }] },
    {
      number: 3,
      items: [
        { ...EVENING, quantity: 5, ...plain },
        { ...ROSE, nameEn: 'Rose', quantity: 1, inscription: 'سارة', extras: [{ ...CARD, text: null }] },
      ],
    },
  ];
  const { boxes, extras, plaques, cards } = listWork(orders);
  expect(boxes.map(({ nameEn, count }) => [nameEn, count])).toEqual([
    ['The Evening Box', 5],
    ['Rose', 3], // it was renamed meanwhile, and is still one box
  ]);
  expect(extras).toMatchObject([{ nameEn: 'Card', count: 3 }]); // the blank one too
  expect(plaques.map(({ text, count, number }) => [text, count, number])).toEqual([
    ['سارة', 2, 7],
    ['سارة', 1, 3],
  ]);
  expect(cards.map(({ text, count, number }) => [text, count, number])).toEqual([['مبروك', 2, 7]]);
});

test('two boxes that were deleted stay two, and a day without orders is empty', () => {
  const gone = (nameEn: string) => ({ ...ROSE, productId: null, nameEn, quantity: 1, ...plain });
  expect(listWork([{ number: 1, items: [gone('A'), gone('B')] }]).boxes).toHaveLength(2);
  expect(listWork([])).toEqual({ boxes: [], extras: [], plaques: [], cards: [] });
});
