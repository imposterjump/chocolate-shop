import { describe, expect, test } from 'vitest';
import { isRare, oldPriceOf, pickBoxes } from '@/server/rules/shop';

const item = (
  slug: string,
  more: { place?: number; stock?: number; cover?: 'cut-out' | 'background' | 'none' } = {},
) => ({
  slug,
  stagePosition: more.place ?? null,
  stock: more.stock ?? 5,
  images: more.cover === 'none' ? [] : [{ isCutout: more.cover !== 'background' }],
});
const names = (items: { slug: string }[]) => items.map(({ slug }) => slug);

describe('the boxes of the landing page (BR-17)', () => {
  test('four places, in their order', () => {
    const items = [1, 2, 3, 4].map((place) => item(`box ${place}`, { place }));
    expect(names(pickBoxes([...items, item('other')]))).toEqual(['box 1', 'box 2', 'box 3', 'box 4']);
  });

  test('three, or only one', () => {
    expect(pickBoxes([1, 2, 3].map((place) => item('box', { place })))).toHaveLength(3);
    expect(names(pickBoxes([item('only', { place: 2 }), item('other')]))).toEqual(['only']);
  });

  test('a box that is sold out is skipped', () => {
    const items = [item('gone', { place: 1, stock: 0 }), item('there', { place: 2 })];
    expect(names(pickBoxes(items))).toEqual(['there']);
  });

  test('all sold out: all of them, they say so', () => {
    const items = [item('first', { place: 1, stock: 0 }), item('second', { place: 2, stock: 0 }), item('other')];
    expect(names(pickBoxes(items))).toEqual(['first', 'second']);
  });

  test('a cover with a background, or none at all, cannot stand on the liquid', () => {
    const items = [
      item('table', { place: 1, cover: 'background' }),
      item('none', { place: 2, cover: 'none' }),
      item('cut out', { place: 3 }),
    ];
    expect(names(pickBoxes(items))).toEqual(['cut out']);
  });

  test('nobody has a place: the first two that can stand there', () => {
    const items = [item('table', { cover: 'background' }), item('a'), item('b'), item('c')];
    expect(names(pickBoxes(items))).toEqual(['a', 'b']);
  });

  test('no photo without background anywhere: the first item alone. Nothing for sale: nothing', () => {
    expect(names(pickBoxes([item('table', { cover: 'background' }), item('none', { cover: 'none' })]))).toEqual([
      'table',
    ]);
    expect(pickBoxes([])).toEqual([]);
  });
});

test('an old price counts only when it was higher (BR-22)', () => {
  const old = (compareAtFils: number | null) => oldPriceOf({ priceFils: 13500, compareAtFils });
  expect([15000, 13500, 12000, null].map(old)).toEqual([15000, null, null, null]);
});

test('"Only n boxes left" from the warning level on, and not when it is sold out', () => {
  expect([0, 1, 5, 6].map((stock) => isRare({ stock, lowStockAt: 5 }))).toEqual([false, true, true, false]);
  expect(isRare({ stock: 1, lowStockAt: 0 })).toBe(false);
});
