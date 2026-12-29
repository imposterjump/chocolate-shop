import { afterAll, beforeEach, expect, test } from 'vitest';
import { newKey } from '@/lib/key';
import { db } from '@/server/db';
import { listStock } from '@/server/queries/items';
import { ItemInput, saveItem } from '@/server/services/items';
import { adjustStock } from '@/server/services/stock';
import { isStandIn } from './stand-in';

let number = 0;
/** A chocolate with this many in stock. */
async function chocolate(stock: number, data: { isVisible?: boolean; archivedAt?: Date } = {}) {
  const texts = { nameEn: 'Rose', nameAr: 'ورد', descriptionEn: 'Rose.', descriptionAr: 'ورد.' };
  const item = { ...texts, slug: `rose-${++number}`, priceFils: 15500, stock, ...data };
  return (await db.product.create({ data: item })).id;
}
const stockOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;
const sell = (id: string, count: number) =>
  db.$executeRaw`UPDATE "Product" SET stock = stock - ${count} WHERE id = ${id}`;
const NOW = new Date('2026-12-29T08:00:00Z');
const save = async (rows: { id: string; seen: number; wanted: number }[], key = `test ${++number}`) => {
  const answer = await adjustStock(db, { key, rows }, NOW);
  return answer.ok ? answer.data : answer.error;
};

beforeEach(async () => {
  await db.product.deleteMany();
  await db.rateLimitBucket.deleteMany();
});
afterAll(async () => {
  await db.product.deleteMany();
  await db.$disconnect();
});

test('what is sold while somebody types is not lost, and the stock never falls below zero', async () => {
  const [rose, evening, garden] = [await chocolate(10), await chocolate(5), await chocolate(7)];
  await sell(rose, 2);
  await sell(evening, 3);
  expect(
    await save([
      { id: rose, seen: 10, wanted: 30 },
      { id: evening, seen: 5, wanted: 0 },
    ]),
  ).toEqual([
    { id: rose, stock: 28, sold: 2 },
    { id: evening, stock: 0, sold: 3 },
  ]);
  expect([await stockOf(rose), await stockOf(evening), await stockOf(garden)]).toEqual([28, 0, 7]);
});

test('without an answer the same is sent again: it counts once, whatever was sold in between', async () => {
  const rose = await chocolate(10);
  const row = { id: rose, seen: 10, wanted: 30 };
  await save([row], 'one press');
  expect(await save([row], 'one press')).toEqual([{ id: rose, stock: 30, sold: 0 }]);
  await sell(rose, 20); // the shop has the number again that the page had shown
  expect(await save([row], 'one press')).toEqual([{ id: rose, stock: 10, sold: 0 }]);
  expect(await save([row], 'another press')).toEqual([{ id: rose, stock: 30, sold: 0 }]);
});

test('a save that never arrived is made up for, also after a sale', async () => {
  const rose = await chocolate(10);
  const row = { id: rose, seen: 10, wanted: 30 };
  // Something breaks after the key was written: both are undone
  const breaks = adjustStock(db, { key: 'one press', rows: [{ ...row, wanted: 3_000_000_000 }] }, NOW);
  await expect(breaks).rejects.toThrow();
  await sell(rose, 2);
  expect(await save([row], 'one press')).toEqual([{ id: rose, stock: 28, sold: 2 }]);
});

test('two people who save one after the other both count', async () => {
  const rose = await chocolate(10);
  await save([{ id: rose, seen: 10, wanted: 15 }]);
  await save([{ id: rose, seen: 10, wanted: 13 }]);
  expect(await stockOf(rose)).toBe(18);
});

test('many people and orders at the same moment: every difference counts once', async ({ skip }) => {
  skip(await isStandIn(), 'needs a real PostgreSQL');
  const [rose, evening] = [await chocolate(100), await chocolate(100)];
  const both = [rose, evening].map((id) => ({ id, seen: 100, wanted: 101 }));
  const saves = Array.from({ length: 10 }, (_, i) => save(i % 2 ? both : both.toReversed()));
  const orders = Array.from({ length: 10 }, () => sell(rose, 1));
  await Promise.all([...saves, ...orders]);
  expect([await stockOf(rose), await stockOf(evening)]).toEqual([100, 110]);
});

test('the same save twice at the same moment counts once', async ({ skip }) => {
  skip(await isStandIn(), 'needs a real PostgreSQL');
  const rose = await chocolate(10);
  await Promise.all([1, 2, 3].map(() => save([{ id: rose, seen: 10, wanted: 30 }], 'one press')));
  expect(await stockOf(rose)).toBe(30);
});

test('a chocolate that was removed meanwhile is left out, a hidden one is not', async () => {
  const [hidden, removed] = [await chocolate(4, { isVisible: false }), await chocolate(4, { archivedAt: new Date() })];
  const answer = await save([hidden, removed].map((id) => ({ id, seen: 4, wanted: 9 })));
  expect(answer).toEqual([{ id: hidden, stock: 9, sold: 0 }]);
  expect(await stockOf(removed)).toBe(4);
  expect((await listStock()).map(({ id, stock }) => ({ id, stock }))).toEqual([{ id: hidden, stock: 9 }]);
});

test('whoever has the editor open can still save afterwards, and nothing is counted twice', async () => {
  const id = await chocolate(10);
  const { updatedAt } = await db.product.findUniqueOrThrow({ where: { id } });
  await save([{ id, seen: 10, wanted: 30 }]);
  const fields = { nameEn: 'Rose', nameAr: 'ورد', descriptionEn: 'Rose.', descriptionAr: 'ورد.', slug: 'rose' };
  const rest = {
    ground: 'PLAIN',
    hasPlaque: false,
    isVisible: true,
    stagePosition: null,
    allergens: [],
    photos: [],
  } as const;
  const numbers = { shelfLifeWeeks: null, priceFils: 16000, compareAtFils: null, seen: 10, wanted: 10, lowStockAt: 5 };
  const input = ItemInput.parse({ key: newKey(), saved: { id, updatedAt }, ...fields, ...rest, ...numbers });
  expect(await saveItem(db, input, new Date())).toMatchObject({ ok: true, data: { stock: 30, sold: 0 } });
});
