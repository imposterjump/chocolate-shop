import { expect, test } from 'vitest';
import { inTurns } from '@/lib/in-turns';

test('two run at the same time, the others wait in their order, and a failure gives its place away too', async () => {
  const inTurn = inTurns(2);
  const begun: number[] = [];
  const ends: ((fails?: boolean) => void)[] = [];
  const work = (i: number) =>
    inTurn(() => {
      begun.push(i);
      return new Promise<number>((done, fail) => {
        ends[i] = (fails) => (fails ? fail(new Error('lost')) : done(i));
      });
    });
  const later = () => new Promise((done) => setTimeout(done));

  const all = [0, 1, 2, 3, 4].map(work);
  const results = Promise.allSettled(all);
  await later();
  expect(begun).toEqual([0, 1]);
  ends[1]?.(true);
  const late = work(5); // comes in the moment in which a place is free: it belongs to the one that waited
  await later();
  expect(begun).toEqual([0, 1, 2]);
  ends[0]?.();
  ends[2]?.();
  await later();
  expect(begun).toEqual([0, 1, 2, 3, 4]);
  ends[3]?.();
  ends[4]?.();
  await later();
  ends[5]?.();
  expect(await late).toBe(5);
  expect((await results).map(({ status }) => status)).toEqual(['fulfilled', 'rejected', ...Array(3).fill('fulfilled')]);
});
