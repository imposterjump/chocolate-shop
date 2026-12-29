import { afterAll, beforeEach, expect, test } from 'vitest';
import { newKey } from '@/lib/key';
import { db } from '@/server/db';
import { ItemInput, saveItem } from '@/server/services/items';
import { isStandIn } from './stand-in';

type Typed = Parameters<typeof ItemInput.parse>[0] & object;
const NOW = new Date('2026-12-29T08:00:00Z');
const LATER = new Date('2026-12-30T08:00:00Z');

const ROSE = {
  key: 'one',
  saved: null,
  nameEn: 'The Rose Box',
  nameAr: 'علبة الورد',
  descriptionEn: 'Raspberry and rose.',
  descriptionAr: 'توت وورد.',
  slug: 'The Rose Box',
  ground: 'RASPBERRY',
  hasPlaque: true,
  isVisible: true,
  stagePosition: null,
  allergens: ['MILK', 'NUTS'],
  shelfLifeWeeks: 3,
  priceFils: 15500,
  compareAtFils: null,
  seen: 0,
  wanted: 10,
  lowStockAt: 5,
  photos: [],
} as const;

/** Saves like the browser: what is typed goes through the same check. */
async function save(typed: object, now = NOW) {
  const result = await saveItem(db, ItemInput.parse({ ...ROSE, key: newKey(), ...typed }), now);
  if (!result.ok) return result.error;
  return db.product.findUniqueOrThrow({
    where: { id: result.data.id },
    include: { images: { orderBy: { position: 'asc' } } },
  });
}
/** Saves a new one and gives back how it is opened again. */
async function open(typed: object = {}) {
  const item = await save(typed);
  if ('code' in item) throw new Error(item.code);
  return { item, saved: { id: item.id, updatedAt: item.updatedAt }, seen: item.stock, wanted: item.stock };
}
const placeOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stagePosition;
const photo = (key: string) => db.productImage.create({ data: { key, width: 960, height: 960, blurDataUrl: '' } });

beforeEach(async () => {
  await db.product.deleteMany();
  await db.productImage.deleteMany();
});
afterAll(async () => {
  await db.product.deleteMany();
  await db.productImage.deleteMany();
  await db.$disconnect();
});

test('a new chocolate is saved with everything, and "new" counts from the first time it is visible', async () => {
  const { seen: _, wanted: __, photos: ___, saved: ____, key: _____, ...typed } = ROSE;
  const { item, ...opened } = await open({ isVisible: false });
  expect(item).toMatchObject({ ...typed, isVisible: false, slug: 'the-rose-box', stock: 10, publishedAt: null });

  const shown = await save({ ...opened, isVisible: true }, NOW);
  expect(shown).toMatchObject({ publishedAt: NOW });
  const again = await save(
    { ...opened, saved: { ...opened.saved, updatedAt: (shown as typeof item).updatedAt } },
    LATER,
  );
  expect(again).toMatchObject({ publishedAt: NOW });
});

test.each<[string, Typed]>([
  ['isVisible', { nameAr: ' ' }],
  ['isVisible', { descriptionEn: '' }],
  ['isVisible', { priceFils: 0 }],
  ['priceFils', { priceFils: 15510 }],
  ['priceFils', { priceFils: 1_000_025 }],
  ['compareAtFils', { compareAtFils: 15500 }],
  ['wanted', { wanted: -1 }],
  ['wanted', { wanted: 10_000 }],
  ['stagePosition', { stagePosition: 5 }],
  ['nameEn', { nameEn: 'x'.repeat(61) }],
])('refuses a wrong %s: %o', (field, typed) => {
  const read = ItemInput.safeParse({ ...ROSE, ...typed });
  expect(read.error?.issues[0]?.path).toEqual([field]);
});

test('hidden it may lack everything', async () => {
  const empty = {
    nameEn: '',
    nameAr: '',
    descriptionEn: '',
    descriptionAr: '',
    slug: '',
    priceFils: 0,
    isVisible: false,
  };
  expect(await save(empty)).toMatchObject({ slug: 'item', priceFils: 0 });
});

test('a character that PostgreSQL refuses is left out, and nobody can add a field of their own', async () => {
  const odd = { nameEn: ' Rose\u0000 Box ', createdAt: LATER, archivedAt: LATER };
  expect(await save(odd)).toMatchObject({ nameEn: 'Rose Box', archivedAt: null });
});

test('the same address gets a number, and one keeps its own', async () => {
  const { saved } = await open();
  expect(await save({})).toMatchObject({ slug: 'the-rose-box-2' });
  const long = 'a'.repeat(60); // with its number it still has to fit into the field
  expect(await save({ slug: long })).toMatchObject({ slug: long });
  expect(await save({ slug: long })).toMatchObject({ slug: `${'a'.repeat(56)}-2` });
  expect(await save({})).toMatchObject({ slug: 'the-rose-box-3' });
  expect(await save({ saved })).toMatchObject({ slug: 'the-rose-box' });
});

test('a save whose answer was lost comes again with the same key: nothing happens twice', async () => {
  const key = newKey();
  const sell = () => db.$executeRaw`UPDATE "Product" SET stock = stock - 2`;
  const first = await save({ key });
  expect(first).toMatchObject({ id: key, stock: 10 });
  await sell();
  expect(await save({ key })).toMatchObject({ id: key, stock: 8, slug: 'the-rose-box' });
  expect(await db.product.count()).toBe(1);

  const saved = { id: key, updatedAt: (first as { updatedAt: Date }).updatedAt };
  const more = { key: newKey(), saved, seen: 8, wanted: 30 };
  expect(await save(more)).toMatchObject({ stock: 30 });
  await sell();
  expect(await save(more)).toMatchObject({ stock: 28 }); // also when the page has the new version by now
  expect(await save({ ...more, key: newKey() })).toMatchObject({ code: 'CHANGED_MEANWHILE' });
});

test('a save that was refused has not used up its key', async () => {
  const { item, ...opened } = await open();
  const key = newKey();
  const old = { id: item.id, updatedAt: LATER };
  expect(await save({ ...opened, key, saved: old, wanted: 30 })).toMatchObject({ code: 'CHANGED_MEANWHILE' });
  expect(await save({ ...opened, key, wanted: 30 })).toMatchObject({ stock: 30 });
});

test('stock is saved as a difference: what was sold meanwhile stays sold', async () => {
  const { item, ...opened } = await open({ wanted: 10 });
  const sell = (quantity: number) =>
    db.$executeRaw`UPDATE "Product" SET stock = stock - ${quantity} WHERE id = ${item.id}`;
  await sell(2);
  const more = await save({ ...opened, wanted: 30 });
  expect(more).toMatchObject({ stock: 28 });

  await sell(20); // 8 are left, the page still shows 28
  const saved = { id: item.id, updatedAt: (more as typeof item).updatedAt };
  expect(await save({ saved, seen: 28, wanted: 10 })).toMatchObject({ stock: 0 }); // never below zero
});

test('whoever saves an older version is told when it was changed, and nothing is written', async () => {
  const { item, ...opened } = await open();
  const first = await save({ ...opened, priceFils: 16000 });
  const { updatedAt } = first as typeof item;
  expect(await save({ ...opened, priceFils: 17000 })).toEqual({
    code: 'CHANGED_MEANWHILE',
    details: { time: updatedAt.toISOString() },
  });
  expect(await save({ ...opened, saved: { id: item.id, updatedAt }, priceFils: 17000 })).toMatchObject({
    priceFils: 17000,
  });

  await db.product.update({ where: { id: item.id }, data: { archivedAt: NOW, isVisible: false } });
  expect(await save(opened)).toEqual({ code: 'NOT_FOUND' }); // removed by somebody else
});

test('a place that is taken: the two swap, or the other one has none', async () => {
  const [a, b] = [await open({ stagePosition: 1 }), await open({ stagePosition: 2 })];
  const c = await open({ stagePosition: 1 }); // a new one takes the place, a has none now
  expect(await Promise.all([a, b, c].map(({ item }) => placeOf(item.id)))).toEqual([null, 2, 1]);

  await save({ ...c, stagePosition: 2 }); // c and b swap
  expect(await Promise.all([a, b, c].map(({ item }) => placeOf(item.id)))).toEqual([null, 1, 2]);
});

test('several savings at the same moment: one place, one address, and nobody loses', async ({ skip }) => {
  skip(await isStandIn(), 'needs a real PostgreSQL');
  const saved = await Promise.all([save({ stagePosition: 1 }), save({ stagePosition: 1 }), save({ stagePosition: 1 })]);
  expect(new Set(saved.map((item) => 'slug' in item && item.slug)).size).toBe(3);
  expect(await db.product.count({ where: { stagePosition: 1 } })).toBe(1);
});

test('five photos, one is replaced: the other four keep their place and their words', async () => {
  const five = await Promise.all(['a', 'b', 'c', 'd', 'e'].map(photo));
  const photos = five.map(({ id, key }) => ({ id, altEn: `Photo ${key}`, altAr: `صورة ${key}` }));
  const { item, ...opened } = await open({ photos });
  expect(item.images.map(({ key, position }) => [key, position])).toEqual([
    ['a', 0],
    ['b', 1],
    ['c', 2],
    ['d', 3],
    ['e', 4],
  ]);

  const { id } = await photo('new');
  const replaced = photos.with(2, { id, altEn: '', altAr: '' });
  const { images } = (await save({ ...opened, photos: replaced })) as typeof item;
  expect(images.map(({ key, altEn }) => [key, altEn])).toEqual([
    ['a', 'Photo a'],
    ['b', 'Photo b'],
    ['new', ''],
    ['d', 'Photo d'],
    ['e', 'Photo e'],
  ]);
  expect(await db.productImage.findUniqueOrThrow({ where: { key: 'c' } })).toMatchObject({ productId: null });

  // One belongs to another chocolate, one was tidied up meanwhile. Nothing is saved, and both are named
  const lost = [
    photos[0],
    { id: 'tidied', altEn: '', altAr: '' },
    { id: (await photo('free')).id, altEn: '', altAr: '' },
  ];
  const gone = { code: 'PHOTOS_GONE', field: `${photos[0]?.id} tidied`, details: { count: 2 } };
  expect(await save({ photos: lost })).toEqual(gone);
  expect(await db.product.count()).toBe(1);
});
