import { describe, expect, test } from 'vitest';
import { isRare, noteFor, oldPriceOf, pickBoxes, pickMore } from '@/server/rules/shop';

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

describe('what stands below the boxes (FR-HOM-04)', () => {
  const four = [1, 2, 3, 4].map((place) => item(`box ${place}`, { place }));

  test('two that are not among them, and only one or none if there are not more', () => {
    expect(names(pickMore([...four, item('a'), item('b'), item('c')]))).toEqual(['a', 'b']);
    expect(names(pickMore([...four, item('a')]))).toEqual(['a']);
    expect(pickMore(four)).toEqual([]);
    expect(pickMore([])).toEqual([]);
  });

  test('first what can be bought: a box that is sold out has left the stage and comes last', () => {
    const [first, ...others] = four;
    const all = [{ ...first, stock: 0 }, ...others, item('a', { stock: 0 }), item('b')] as typeof four;
    expect(names(pickMore(all))).toEqual(['b', 'box 1']);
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

describe('one note at most (BR-19 to 21)', () => {
  const NOW = new Date('2026-12-28T10:00:00Z');
  const ago = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
  const note = (more: { stock?: number; publishedAt?: Date | null; id?: string }) =>
    noteFor({ id: 'box', stock: 20, lowStockAt: 5, publishedAt: ago(100), ...more }, NOW, 'best');

  test.each([
    ['nothing to say', {}, null],
    ['never published', { publishedAt: null }, null],
    ['sold out', { stock: 0 }, { code: 'SOLD_OUT' }],
    ['at the warning level', { stock: 5 }, { code: 'LEFT', count: 5 }],
    ['one above it', { stock: 6 }, null],
    ['on day 14', { publishedAt: ago(13.99) }, { code: 'NEW' }],
    ['on day 15', { publishedAt: ago(14) }, null],
    ['sold most often', { id: 'best' }, { code: 'MOST_ORDERED' }],
    ['new and sold most often', { id: 'best', publishedAt: ago(1) }, { code: 'NEW' }],
    ['nearly gone, new and sold most often', { id: 'best', stock: 1, publishedAt: ago(1) }, { code: 'LEFT', count: 1 }],
    ['all of it', { id: 'best', stock: 0, publishedAt: ago(1) }, { code: 'SOLD_OUT' }],
  ])('%s', (_, item, expected) => {
    expect(note(item)).toEqual(expected);
  });
});
