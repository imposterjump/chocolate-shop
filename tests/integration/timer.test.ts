import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { db } from '@/server/db';
import { storage } from '@/server/storage';
import { runJobs } from '@/server/timer';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, readOrder } from './shop';

const DAY = 24 * 60 * 60_000;
const ago = (days: number, more = 0) => new Date(NOW.getTime() - days * DAY - more);

beforeEach(async () => {
  await givenShop();
  await db.productImage.deleteMany();
  await db.rateLimitBucket.deleteMany();
  await db.rateLimit.deleteMany();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

const photo = (key: string, createdAt: Date) => ({ key, createdAt, width: 1, height: 1, blurDataUrl: '' });

test('photos without a chocolate go after a day, except those that an old order still shows', async () => {
  const remove = vi.spyOn(storage, 'remove').mockResolvedValue();
  const box = await givenItem(100, { images: { create: photo('products/own', ago(9)) } });
  await givenOrder([line(box)]);
  await db.productImage.updateMany({ data: { productId: null } }); // it has another photo now
  const other = await givenItem(100, { images: { create: photo('products/other', ago(9)) } });
  await db.productImage.createMany({ data: [photo('products/old', ago(1, 1)), photo('products/new', ago(1))] });

  await runJobs(NOW);
  expect((await db.productImage.findMany({ orderBy: { key: 'asc' } })).map(({ key }) => key)).toEqual([
    'products/new',
    'products/other',
    'products/own',
  ]);
  expect(remove.mock.calls).toEqual([['products/old']]);
  expect(await db.productImage.count({ where: { productId: other.id } })).toBe(1);
});

test('a photo that is saved while the lost ones are removed stays', async () => {
  const { id: productId } = await givenItem(100);
  await db.productImage.createMany({ data: [photo('products/a', ago(2)), photo('products/b', ago(2))] });
  // While the file of the first one is removed, somebody saves the other one
  const remove = vi.spyOn(storage, 'remove').mockImplementation(async () => {
    await db.productImage.updateMany({ data: { productId } });
  });
  await runJobs(NOW);
  expect([remove.mock.calls.length, await db.productImage.count({ where: { productId } })]).toEqual([1, 1]);
});

test('counters whose time is over, and devices of orders that were finished long ago', async () => {
  await db.rateLimitBucket.createMany({
    data: [
      { key: 'over', count: 1, resetAt: new Date(NOW.getTime() - 1) },
      { key: 'running', count: 1, resetAt: NOW },
    ],
  });
  await db.rateLimit.createMany({
    data: [
      { id: 'old', key: 'old', count: 1, lastRequest: ago(1, 1).getTime() },
      { id: 'new', key: 'new', count: 1, lastRequest: ago(1).getTime() },
    ],
  });
  const box = await givenItem(100);
  const device = (endpoint: string) => ({ endpoint, p256dh: '', auth: '' });
  const states = { delivered: { deliveredAt: ago(30, 1) }, cancelled: { cancelledAt: ago(30, 1) }, open: {} };
  const recent = { recent: { deliveredAt: ago(30) } };
  for (const [name, data] of Object.entries({ ...states, ...recent })) {
    const contact = { name, email: `${name}@example.com`, phone: '+971501234567' };
    const { id } = await givenOrder([line(box)], { to: { branchId: 'quoz' }, contact, payment: 'CARD' });
    await db.order.update({
      where: { id },
      data: { ...data, paymentExpiresAt: null, pushDevices: { create: device(name) } },
    });
  }

  await runJobs(NOW);
  expect((await db.rateLimitBucket.findMany()).map(({ key }) => key)).toEqual(['running']);
  expect((await db.rateLimit.findMany()).map(({ key }) => key)).toEqual(['new']);
  const left = await db.pushSubscription.findMany({ orderBy: { endpoint: 'asc' } });
  expect(left.map(({ endpoint }) => endpoint)).toEqual(['open', 'recent']);
});

test('a job that breaks does not stop the others', async () => {
  const order = await givenOrder([line(await givenItem(100))], { payment: 'CARD' });
  await db.productImage.create({ data: photo('products/old', ago(2)) });
  await db.rateLimitBucket.create({ data: { key: 'over', count: 1, resetAt: ago(1) } });
  vi.spyOn(storage, 'remove').mockRejectedValue(new Error('the disk is full'));
  await runJobs(new Date(NOW.getTime() + DAY));
  expect((await readOrder(order.id)).status).toBe('CANCELLED');
  expect(await db.rateLimitBucket.count()).toBe(0);
});
