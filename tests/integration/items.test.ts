import { afterAll, expect, test } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/server/db';
import { listItems } from '@/server/queries/items';

afterAll(async () => {
  await db.product.deleteMany();
  await db.$disconnect();
});

const add = (slug: string, more: Partial<Prisma.ProductCreateInput>) =>
  db.product.create({
    data: { slug, nameEn: slug, nameAr: slug, descriptionEn: '', descriptionAr: '', isVisible: true, ...more },
  });

test('the shop lists what is visible: the places of the landing page first, then the oldest', async () => {
  await add('younger', { createdAt: new Date('2026-12-02') });
  await add('older', { createdAt: new Date('2026-12-01') });
  await add('place-2', { stagePosition: 2 });
  await add('place-1', { stagePosition: 1 });
  await add('hidden', { isVisible: false });
  await add('removed', { archivedAt: new Date() });

  expect((await listItems()).map(({ slug }) => slug)).toEqual(['place-1', 'place-2', 'older', 'younger']);
});

test('an item comes with its sizes in order and its cover, without the sizes that were removed', async () => {
  const size = (nameEn: string, position: number) => ({ nameEn, nameAr: nameEn, priceFils: 9500, position });
  const photo = (key: string, position: number) => ({ key, position, width: 1600, height: 1600, blurDataUrl: '' });
  await add('box', {
    stagePosition: 3,
    sizes: { create: [size('16', 1), size('9', 0), { ...size('4', 2), archivedAt: new Date() }] },
    images: { create: [photo('second', 1), photo('cover', 0)] },
  });

  const box = (await listItems()).find(({ slug }) => slug === 'box');
  expect(box?.sizes.map(({ nameEn }) => nameEn)).toEqual(['9', '16']);
  expect(box?.images.map(({ key }) => key)).toEqual(['cover']);
});
