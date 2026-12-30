import { expect, test } from 'vitest';
import {
  addLine,
  boxesOf,
  countItems,
  EMPTY,
  linesLeft,
  openCart,
  packCart,
  removeLine,
  replaceLine,
  setQuantity,
} from '@/lib/cart';
import type { CartLine } from '@/lib/types';

const NOW = Date.UTC(2026, 11, 29);
const DAY = 24 * 60 * 60_000;
let n = 0;
const line = (productId: string, more: Partial<CartLine> = {}): CartLine => ({
  id: `line ${++n}`,
  productId,
  quantity: 1,
  extras: [],
  ...more,
});
const ribbon = { extraId: 'ribbon' };
const card = (text: string) => ({ extraId: 'card', text });

test('the same box with the same wishes adds up, in whatever order its extras were chosen', () => {
  const [plain, gift] = [line('rose', { quantity: 2 }), line('rose', { extras: [ribbon, card('Hello')] })];
  const lines = [plain, gift];
  expect(addLine(lines, line('rose', { quantity: 3 }))).toEqual([{ ...plain, quantity: 5 }, gift]);
  expect(addLine(lines, line('rose', { extras: [card('Hello'), ribbon] }))).toEqual([plain, { ...gift, quantity: 2 }]);
  for (const other of [
    line('evening'),
    line('rose', { inscription: 'Sara' }),
    line('rose', { extras: [ribbon] }),
    line('rose', { extras: [ribbon, card('Hello!')] }),
  ]) {
    expect(addLine(lines, other)).toEqual([...lines, other]);
  }
});

test('no more than 50 of one line and 30 lines', () => {
  const full = Array.from({ length: 30 }, (_, i) => line(`box ${i}`, { quantity: 48 }));
  expect(addLine(full, line('another'))).toBeNull();
  expect(addLine(full, line('box 3', { quantity: 9 }))?.[3]).toMatchObject({ quantity: 50 });
  expect(addLine(full.slice(1), line('another'))).toHaveLength(30);
});

test('quantities, and a line that is removed', () => {
  const [a, b] = [line('rose'), line('evening')];
  expect(setQuantity([a, b], b.id, 4)).toEqual([a, { ...b, quantity: 4 }]);
  expect([0, 51].map((quantity) => setQuantity([a], a.id, quantity)[0]?.quantity)).toEqual([1, 50]);
  expect(removeLine([a, b], a.id)).toEqual([b]);
  expect(countItems([a, { ...b, quantity: 4 }])).toBe(5);
});

test('the list counts every box of a chocolate, and may only take the plain ones away', () => {
  const plain = line('rose', { quantity: 2 });
  const named = line('rose', { inscription: 'Sara' });
  const gift = line('rose', { extras: [ribbon], quantity: 3 });
  expect(boxesOf([named, line('evening'), plain, gift], 'rose')).toEqual({ count: 6, plain });
  expect(boxesOf([named, gift], 'rose')).toEqual({ count: 4, plain: undefined });
  expect(boxesOf([], 'rose')).toEqual({ count: 0, plain: undefined });
});

test('a line that is changed keeps its place, and becomes one with another that is the same now', () => {
  const [a, b, c] = [line('rose', { inscription: 'Sara' }), line('evening'), line('rose', { quantity: 3 })];
  const changed = { ...c, quantity: 2, inscription: 'Omar' };
  expect(replaceLine([a, b, c], changed)).toEqual([a, b, changed]);
  expect(replaceLine([a, b, c], { ...c, inscription: 'Sara' })).toEqual([
    b,
    { ...c, inscription: 'Sara', quantity: 4 },
  ]);
  expect(replaceLine([a, b], changed)).toEqual([a, b]); // removed in another tab meanwhile
});

test('an order takes what was in it, and leaves what was added since', () => {
  const [rose, saffron, evening] = [line('rose', { quantity: 2 }), line('saffron'), line('evening')];
  const taken = [rose, saffron];
  expect(linesLeft({ lines: taken, taken })).toEqual([]);
  expect(linesLeft({ lines: [...taken, evening], taken })).toEqual([evening]);
  expect(linesLeft({ lines: [{ ...rose, quantity: 5 }], taken })).toEqual([{ ...rose, quantity: 3 }]);
  const forOmar = { ...rose, inscription: 'Omar' }; // changed since: that is another box
  expect(linesLeft({ lines: [forOmar], taken })).toEqual([forOmar]);
  expect(linesLeft({ lines: taken })).toEqual([]); // kept by an older version
});

test('it is there again tomorrow, for 30 days', () => {
  const photo = { key: 'products/a', width: 960, height: 960, blurDataUrl: '', isCutout: true };
  const cart = {
    lines: [line('rose')],
    last: { slug: 'rose', photo, ground: 'PLAIN' as const, hasPlaque: true },
    ordered: 'token',
    taken: [line('rose')],
  };
  const stored = packCart(cart, NOW);
  expect(openCart(stored, NOW + 30 * DAY - 1)).toEqual(cart);
  expect(openCart(stored, NOW + 30 * DAY)).toEqual(EMPTY);
});

test('what cannot be understood is left out, and nothing breaks', () => {
  for (const broken of [null, '', 'null', '{}', '[]', '{"v":2,"at":0,"lines":[]}', `{"v":1,"at":${NOW},"lines":{}}`]) {
    expect(openCart(broken, NOW)).toEqual(EMPTY);
  }
  const good = line('rose', { inscription: 'Sara', extras: [ribbon, card('Hello')] });
  const bad = [
    null,
    7,
    {},
    { ...good, id: 1 },
    { ...good, productId: undefined },
    { ...good, quantity: 0 },
    { ...good, quantity: 1.5 },
    { ...good, quantity: 51 },
    { ...good, quantity: '2' },
    { ...good, inscription: 5 },
    { ...good, extras: undefined },
    { ...good, extras: [null] },
    { ...good, extras: [{ extraId: 'card', text: 5 }] },
  ];
  expect(openCart(JSON.stringify({ v: 1, at: NOW, lines: [...bad, good] }), NOW).lines).toEqual([good]);
});
