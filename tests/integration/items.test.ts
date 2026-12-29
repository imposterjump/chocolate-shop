import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { db } from '@/server/db';
import { listItems } from '@/server/queries/items';
import { getItem, getShop } from '@/server/queries/shop';
import { removeItem, restoreItem } from '@/server/services/items';

// Every read here is a new one, not the remembered answer of one request
vi.mock('react', async (original) => ({ ...(await original<object>()), cache: (read: unknown) => read }));

const NOW = new Date('2026-12-29T08:00:00Z');
let box = '';

const add = (slug: string, data: object = {}) =>
  db.product.create({
    data: {
      slug,
      nameEn: slug,
      nameAr: slug,
      descriptionEn: 'One sentence',
      descriptionAr: 'جملة',
      priceFils: 15500,
      isVisible: true,
      ...data,
    },
  });

beforeEach(async () => {
  await db.product.deleteMany();
  ({ id: box } = await add('rose', { stagePosition: 2 }));
});
afterAll(async () => {
  await db.product.deleteMany();
  await db.$disconnect();
});

test('a removed chocolate leaves the shop and its place, and the owner still sees it', async () => {
  await removeItem(db, box, NOW);
  expect(await getShop()).toHaveLength(0);
  expect(await getItem('rose')).toBeNull();
  expect(await listItems()).toMatchObject([{ id: box, archivedAt: NOW, isVisible: false, stagePosition: null }]);
  await add('evening', { stagePosition: 2 }); // its place is free

  await removeItem(db, box, new Date('2026-12-30T08:00:00Z')); // pressed twice
  expect(await db.product.findUniqueOrThrow({ where: { id: box } })).toMatchObject({ archivedAt: NOW });
});

test('from the list it comes back hidden and without a place', async () => {
  await removeItem(db, box, NOW);
  await restoreItem(db, { id: box, isVisible: false, stagePosition: null });
  expect(await listItems()).toMatchObject([{ id: box, archivedAt: null, isVisible: false, stagePosition: null }]);

  // Somebody with an old list presses "Restore" once more: it is in the shop by now, and stays there
  await db.product.update({ where: { id: box }, data: { isVisible: true, stagePosition: 1 } });
  await restoreItem(db, { id: box, isVisible: false, stagePosition: null });
  expect(await getShop()).toMatchObject([{ id: box, stagePosition: 1 }]);
});

test('"Undo" brings back everything, the place only as long as nobody has taken it', async () => {
  const before = { id: box, isVisible: true, stagePosition: 2 };
  await removeItem(db, box, NOW);
  await restoreItem(db, before);
  expect(await getShop()).toMatchObject([before]);

  await removeItem(db, box, NOW);
  await add('evening', { stagePosition: 2 });
  await restoreItem(db, before);
  expect(await getItem('rose')).toMatchObject({ id: box, stagePosition: null });
});
