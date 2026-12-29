import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/generated/prisma/enums';
import { db } from '@/server/db';
import { getItem, getMostOrderedId, getShop } from '@/server/queries/shop';

const cleanUp = async () => {
  await db.order.deleteMany();
  await db.customer.deleteMany();
  await db.product.deleteMany();
};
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

test('"Most ordered" is the item sold most often in the last 30 days (BR-21)', async () => {
  const DAY = 24 * 60 * 60 * 1000;
  const START = Date.parse('2026-12-28T10:00:00Z');
  const customer = await db.customer.create({
    data: { name: 'Sara', email: 'sara@example.com', phone: '+971501234567' },
  });
  let number = 0;
  const sell = (productId: string, quantity: number, more: { status?: OrderStatus; daysAgo?: number } = {}) =>
    db.order.create({
      data: {
        token: `token ${++number}`,
        idempotencyKey: `key ${number}`,
        customerId: customer.id,
        status: more.status ?? 'DELIVERED',
        locale: 'en',
        contactName: 'Sara',
        contactEmail: 'sara@example.com',
        contactPhone: '+971501234567',
        emirate: 'DUBAI',
        area: 'Marina',
        addressLine: 'Street 1',
        dueFrom: new Date(START),
        dueUntil: new Date(START),
        subtotalFils: 0,
        deliveryFeeFils: 0,
        totalFils: 0,
        vatRateBps: 500,
        vatFils: 0,
        paymentMethod: 'CASH',
        placedAt: new Date(START - (more.daysAgo ?? 1) * DAY),
        items: { create: { productId, nameEn: '', nameAr: '', unitPriceFils: 0, quantity, lineTotalFils: 0 } },
      },
    });
  // The answer is remembered for 10 minutes, so each question comes a little later
  let minutes = 0;
  const later = (by = 11) => {
    minutes += by;
    return getMostOrderedId(START + minutes * 60_000);
  };
  expect(await later()).toBeNull(); // nothing was sold yet

  const [older, younger, hidden] = await Promise.all(
    ['sold-older', 'sold-younger', 'sold-hidden'].map((slug, i) =>
      add(slug, { createdAt: new Date(START + i * DAY), isVisible: slug !== 'sold-hidden' }),
    ),
  );
  if (!older || !younger || !hidden) throw new Error('nothing to sell');
  await sell(hidden.id, 50); // nobody sees it, so it cannot carry the note
  await sell(younger.id, 3);
  await sell(older.id, 1);
  await sell(older.id, 1);
  expect(await later(5)).toBeNull(); // still remembered
  expect(await later()).toBe(younger.id);
  await expect(getMostOrderedId(9e15)).rejects.toThrow(); // no such day. An error is not remembered

  await sell(older.id, 1);
  const many = [later(), later(0), later(0)];
  expect(new Set(many).size).toBe(1); // many visitors at once ask only once
  expect(await many[0]).toBe(older.id); // three each, so the older item

  await sell(younger.id, 9, { status: 'CANCELLED' });
  await sell(younger.id, 9, { status: 'AWAITING_PAYMENT' });
  await sell(younger.id, 9, { daysAgo: 31 });
  expect(await later()).toBe(older.id);
});
