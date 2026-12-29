import { afterAll, beforeEach, expect, test } from 'vitest';
import { db } from '@/server/db';
import { giveBack, mayTry, takeOne } from '@/server/services/limits';

const NOW = new Date('2026-12-29T08:00:00Z');
const after = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);
const take = (seconds = 0, key = 'one') => takeOne(db, key, 3, 60, after(seconds));

beforeEach(async () => {
  await db.rateLimitBucket.deleteMany();
});
afterAll(async () => {
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

test('the limit, one above, and again after the time, which runs from the first one', async () => {
  expect([await take(), await take(30), await take(59), await take(59)]).toEqual([true, true, true, false]);
  expect(await take(59, 'two')).toBe(true); // somebody else
  expect([await take(60), await take(61), await take(62), await take(63)]).toEqual([true, true, true, false]);
});

test('30 at once count 30', async () => {
  const answers = await Promise.all(Array.from({ length: 30 }, () => take()));
  expect(answers.filter(Boolean)).toHaveLength(3);
  expect(await db.rateLimitBucket.findMany()).toMatchObject([{ key: 'one', count: 30 }]);
});

test('nobody can read from the table who it was', async () => {
  await mayTry(db, 'order', 'sara@example.com', NOW);
  await mayTry(db, 'find', 'sara@example.com', NOW);
  const keys = (await db.rateLimitBucket.findMany({ orderBy: { key: 'asc' } })).map(({ key }) => key);
  expect(keys).toEqual([expect.stringMatching(/^find [\w-]{43}$/), expect.stringMatching(/^order [\w-]{43}$/)]);
  expect(keys[0]?.slice(5)).toBe(keys[1]?.slice(6));
});

test('a try is given back, to the one it belongs to, and never below nothing', async () => {
  const counts = async () =>
    (await db.rateLimitBucket.findMany({ orderBy: { count: 'asc' } })).map(({ count }) => count);
  await giveBack(db, 'find', 'sara'); // nothing was counted
  expect(await counts()).toEqual([]);
  for (const who of ['sara', 'omar', 'omar']) await mayTry(db, 'find', who, NOW);
  await giveBack(db, 'find', 'sara');
  await giveBack(db, 'find', 'sara');
  expect(await counts()).toEqual([0, 2]);
});
