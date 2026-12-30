import { afterAll, beforeEach, expect, test } from 'vitest';
import { newKey } from '@/lib/key';
import type { PlaceOrderInput } from '@/lib/types';
import { db } from '@/server/db';
import { ItemInput, saveItem } from '@/server/services/items';
import { placeOrder } from '@/server/services/orders';
import { cancelByCustomer } from '@/server/services/status';
import { adjustStock } from '@/server/services/stock';
import { closeShop, givenCode, givenItem, givenShop, HOME, line, NOW, orderInput, PICKUP } from './shop';

// Everything here happens at the same moment, each call with its own connection. If one run in twenty fails, there is a
// mistake, not bad luck

beforeEach(async () => {
  await givenShop();
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

/** Somebody else for every number, so that nobody has too many open orders. */
const person = (n: number) => ({
  name: `Buyer ${n}`,
  email: `buyer${n}@example.com`,
  phone: `+97150${String(1_000_000 + n)}`,
});
const atOnce = <T>(count: number, work: (n: number) => Promise<T>) =>
  Promise.all(Array.from({ length: count }, (_, n) => work(n)));
/** The inputs first, so that nothing but the orders themselves happens at once. "placed", or why it was refused. */
async function order(count: number, input: (n: number) => Promise<PlaceOrderInput>) {
  const inputs = await atOnce(count, input);
  return atOnce(count, async (n) => {
    const answer = await placeOrder(db, inputs[n] as PlaceOrderInput, { now: NOW });
    return answer.ok ? 'placed' : answer.error.code;
  });
}
const countOf = (answers: string[]) => {
  const count: Record<string, number> = {};
  for (const answer of answers) count[answer] = (count[answer] ?? 0) + 1;
  return count;
};
const stockOf = async ({ id }: { id: string }) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;

test('T1: 50 buyers and 10 boxes make 10 orders', async () => {
  const box = await givenItem(100);
  // Pickups. Deliveries of one time would already wait for each other there
  const answers = await order(50, (n) => orderInput([line(box)], { to: PICKUP, contact: person(n) }));
  expect(countOf(answers)).toEqual({ placed: 10, OUT_OF_STOCK: 40 });
  expect([await stockOf(box), await db.order.count(), await db.customer.count()]).toEqual([0, 10, 10]);
});

/** Everybody gets the same order, and only one of them is told that it is new: that one sends the emails. */
async function expectOneOrder(answers: Awaited<ReturnType<typeof placeOrder>>[]) {
  const [order, ...more] = await db.order.findMany({ select: { id: true, number: true, token: true } });
  expect(more).toEqual([]);
  const same = { orderId: order?.id, number: order?.number, token: order?.token };
  for (const answer of answers) expect(answer).toMatchObject({ ok: true, data: same });
  expect(answers.filter((answer) => answer.ok && !answer.data.isOld)).toHaveLength(1);
}

test('T2: the same key five times is one order, and everybody gets it', async () => {
  const input = await orderInput([line(await givenItem(100))]);
  const answers = await atOnce(5, () => placeOrder(db, input, { now: NOW }));
  await expectOneOrder(answers);
});

test('T5: the last use of a code is given once', async () => {
  await givenCode('LAST', { usageLimit: 1 });
  // Another chocolate for each. With the same one they would already wait for each other at its stock
  const answers = await order(10, async (n) => {
    const box = await givenItem(100, { stock: 1 });
    return orderInput([line(box)], { to: PICKUP, code: 'LAST', contact: person(n) });
  });
  expect(countOf(answers)).toEqual({ placed: 1, CODE_LIMIT: 9 });
  expect(await db.product.count({ where: { stock: 1 } })).toBe(9); // whoever was refused has taken nothing
});

test('T6: the last place of a time is given once, and pickups need none', async () => {
  const box = await givenItem(100, { stock: 100 });
  await db.timeWindow.update({ where: { id: 'afternoon' }, data: { maxOrders: 1 } });
  const answers = await order(8, (n) => orderInput([line(box)], { to: n < 5 ? HOME : PICKUP, contact: person(n) }));
  expect(countOf(answers.slice(0, 5))).toEqual({ placed: 1, SLOT_FULL: 4 });
  expect(countOf(answers.slice(5))).toEqual({ placed: 3 });
});

test('T11: the same key twice, for the last box and the last use of a code: both answers show the one order', async () => {
  const box = await givenItem(100, { stock: 1 });
  await givenCode('LAST', { usageLimit: 1 });
  const input = await orderInput([line(box)], { code: 'LAST' });
  await expectOneOrder(await atOnce(2, () => placeOrder(db, input, { now: NOW })));
});

test('two first orders of the same person make one customer', async () => {
  const box = await givenItem(100);
  expect(countOf(await order(2, () => orderInput([line(box)])))).toEqual({ placed: 2 });
  expect([await db.order.count(), await db.customer.count()]).toEqual([2, 1]);
});

// The proof for "every lock is FOR NO KEY UPDATE" in ARCHITECTURE 7.4: with FOR UPDATE the database has to end some of them
test('crossed: 40 orders of two items in both directions, half of them pickups, never wait for each other', async () => {
  const [rose, evening] = [await givenItem(100, { stock: 40 }), await givenItem(100, { stock: 40 })];
  const answers = await order(40, (n) => {
    const lines = [line(rose), line(evening)];
    return orderInput(n % 4 < 2 ? lines : lines.toReversed(), { to: n % 2 ? PICKUP : HOME, contact: person(n) });
  });
  expect(countOf(answers)).toEqual({ placed: 40 });
  expect([await stockOf(rose), await stockOf(evening)]).toEqual([0, 0]);
});

test('mixed: orders, cancellations, the stock page and the editor on the same three items. Every box is accounted for', async () => {
  const texts = { nameAr: 'علبة', descriptionEn: 'One sentence.', descriptionAr: 'جملة واحدة.' };
  const items = await atOnce(3, (n) =>
    givenItem(100, { stock: 500, nameEn: `Box ${n}`, stagePosition: n + 1, ...texts }),
  );
  let seed = 7;
  /** A whole number below `end`, the same ones in every run. */
  const random = (end: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % end;
  };
  const cart = () => items.filter(() => random(2)).map((item) => line(item, 1 + random(3)));
  const change = new Map(items.map(({ id }) => [id, 0])); // what has to come out for every item
  const count = (id: string | null, boxes: number) => change.set(id ?? '', (change.get(id ?? '') ?? 0) + boxes);

  const buy = async (n: number) => {
    const lines = [...cart(), line(items[n % 3] ?? { id: '' })];
    const input = await orderInput(n % 2 ? lines : lines.toReversed(), {
      to: n % 4 ? HOME : PICKUP,
      contact: person(n),
    });
    return async () => {
      const answer = await placeOrder(db, input, { now: NOW });
      if (!answer.ok) throw new Error(answer.error.code);
      for (const { productId, quantity } of input.lines) count(productId, -quantity);
      return answer.data;
    };
  };
  const cancel = async (n: number) => {
    const { token } = await (await buy(1000 + n))();
    return async () => {
      expect(await cancelByCustomer(db, token, NOW)).toMatchObject({ ok: true });
      const order = await db.order.findUniqueOrThrow({ where: { token }, include: { items: true } });
      for (const { productId, quantity } of order.items) count(productId, quantity);
    };
  };
  const correct = async () => {
    const rows = items.toReversed().map(({ id }) => ({ id, seen: 500, wanted: 495 + random(11) }));
    return async () => {
      await adjustStock(db, { key: newKey(), rows }, NOW);
      for (const { id, seen, wanted } of rows) count(id, wanted - seen);
    };
  };
  let edited = 0;
  const edit = async (n: number) => {
    const [id, add, stagePosition] = [items[n % 3]?.id ?? '', random(11) - 5, 1 + random(3)]; // it may push out another one
    return async () => {
      const item = await db.product.findUniqueOrThrow({ where: { id } });
      const [saved, wanted] = [{ id, updatedAt: item.updatedAt }, item.stock + add];
      const typed = { ...item, key: newKey(), saved, seen: item.stock, wanted, stagePosition, photos: [] };
      const answer = await saveItem(db, ItemInput.parse(typed), NOW);
      if (!answer.ok) return expect(answer.error.code).toBe('CHANGED_MEANWHILE'); // another one of these was faster
      edited++;
      count(id, add);
    };
  };

  const jobs: { at: number; run: () => Promise<unknown> }[] = [];
  for (let n = 0; n < 200; n++) {
    const prepare = n < 100 ? buy : n < 140 ? cancel : n < 170 ? correct : edit;
    jobs.push({ at: random(1000), run: await prepare(n) });
  }
  jobs.sort((a, b) => a.at - b.at);
  for (let n = 0; n < jobs.length; n += 40) await Promise.all(jobs.slice(n, n + 40).map(({ run }) => run()));

  expect(edited).toBeGreaterThan(5);
  for (const item of items) expect(await stockOf(item)).toBe(500 + (change.get(item.id) ?? 0));
});
