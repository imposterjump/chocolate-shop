import { afterAll, expect, test } from 'vitest';
import { db } from '@/server/db';
import { fold } from '@/server/rules/search';

afterAll(() => db.$disconnect());

// Whoever adds a letter to one of the two and forgets the other finds nobody with it
test('the database makes every letter the same one as the shop does', async () => {
  // All that its Unicode knows. What came later is a letter in nobody's name yet
  const letters = await db.$queryRaw<{ one: string; folded: string }[]>`
    SELECT one, fold(one) AS folded
    FROM (SELECT chr(n) one FROM generate_series(1, 55295) n UNION ALL SELECT chr(n) FROM generate_series(57344, 131071) n)
    WHERE unicode_assigned(one)`;
  expect(letters.length).toBeGreaterThan(90_000);
  expect(letters.filter(({ one, folded }) => fold(one) !== folded)).toEqual([]);
});
