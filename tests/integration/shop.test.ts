import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/server/db';
import { getItem, getShop } from '@/server/queries/shop';

const cleanUp = () => db.product.deleteMany();
beforeAll(cleanUp); // what an interrupted run has left
afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

const add = (slug: string, more: Partial<Prisma.ProductCreateInput>) =>
  db.product.create({
    data: {
      slug,
      nameEn: slug,
      nameAr: slug,
      descriptionEn: '',
      descriptionAr: '',
      priceFils: 16500,
      isVisible: true,
      ...more,
    },
  });

test('the shop lists what is visible: the places of the landing page first, then the oldest', async () => {
  await add('younger', { createdAt: new Date('2026-12-02') });
  await add('older', { createdAt: new Date('2026-12-01') });
  await add('place-2', { stagePosition: 2 });
  await add('place-1', { stagePosition: 1 });
  await add('hidden', { isVisible: false });
  await add('removed', { archivedAt: new Date() });

  expect((await getShop()).map(({ slug }) => slug)).toEqual(['place-1', 'place-2', 'older', 'younger']);
});

test('an item comes with its cover alone, its own page has all photos', async () => {
  const photo = (key: string, position: number) => ({ key, position, width: 1600, height: 1600, blurDataUrl: '' });
  await add('box', { stagePosition: 3, images: { create: [photo('second', 1), photo('cover', 0)] } });

  const box = (await getShop()).find(({ slug }) => slug === 'box');
  expect(box?.images.map(({ key }) => key)).toEqual(['cover']);
  expect((await getItem('box'))?.images.map(({ key }) => key)).toEqual(['cover', 'second']);
});

test('an item that is hidden, removed or unknown has no page', async () => {
  expect(await getItem('older')).not.toBeNull();
  for (const slug of ['hidden', 'removed', 'unknown', '']) expect(await getItem(slug)).toBeNull();
});
