import { afterAll, beforeEach, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import { PAGE_SIZE } from '@/lib/limits';
import { readWhere } from '@/lib/order-desk';
import { db } from '@/server/db';
import { getNewNumbers, getOrderForTeam, listOrders } from '@/server/queries/order-desk';
import { getOrderByToken } from '@/server/queries/orders';
import { addNote } from '@/server/services/status';
import { invite, removePeople } from './people';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW } from './shop';

// What the team sees first: every order in its place, and a search that finds it

const HOUR = 60 * 60_000;
let sample: Awaited<ReturnType<typeof givenOrder>>;
beforeEach(async () => {
  await givenShop();
  sample = await givenOrder([line(await givenItem(100))]);
  await db.order.deleteMany();
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

/** Orders without boxes, so that hundreds of them are made at once. n decides when they are due and were placed. */
async function given(status: OrderStatus, count: number, from: number, more: object = {}) {
  const { id: _, items: __, events: ___, ...order } = sample;
  await db.order.createMany({
    data: Array.from({ length: count }, (_, n) => ({
      ...order,
      status,
      number: from + n,
      token: `token-${from + n}`,
      idempotencyKey: `key-${from + n}`,
      dueFrom: new Date(+NOW + n * HOUR),
      placedAt: new Date(+NOW + n * HOUR),
      ...more,
    })),
  });
}
const numbers = async (where: Parameters<typeof readWhere>[0] = {}) => {
  const { orders, pages } = await listOrders(readWhere(where));
  return { all: orders.map(({ number }) => number), pages };
};
const upwards = (from: number, count: number) => Array.from({ length: count }, (_, n) => from + n);

test('all: what is still to do by the time it is due, then what is over, across the pages', async () => {
  await given('NEW', 60, 1000);
  await given('DELIVERED', 60, 2000);
  const pages = [];
  for (const page of ['1', '2', '3', '4']) pages.push(await numbers({ page }));
  expect(pages.map(({ all }) => all.length)).toEqual([PAGE_SIZE, PAGE_SIZE, 20, 0]);
  expect(pages[0]?.pages).toBe(3);
  const delivered = upwards(2000, 60).reverse(); // the newest first
  expect(pages.flatMap(({ all }) => all)).toEqual([...upwards(1000, 60), ...delivered]);
});

test('all: what has to be made stands before what is on its way, also in a search', async () => {
  await given('OUT_FOR_DELIVERY', 3, 1000);
  await given('PREPARING', 30, 2000);
  await given('NEW', 30, 3000, { dueFrom: new Date(+NOW + 100 * HOUR) });
  await given('AWAITING_PAYMENT', 1, 4000, { dueFrom: new Date(+NOW + 200 * HOUR) });
  await given('CANCELLED', 1, 5000);
  const [first, second] = [await numbers(), await numbers({ page: '2' })];
  const made = [...first.all, ...second.all];
  expect(made.slice(0, 30)).toEqual(upwards(2000, 30));
  expect(made.slice(30, 60).toSorted()).toEqual(upwards(3000, 30)); // due at the same moment
  expect(made.slice(60)).toEqual([1000, 1001, 1002, 4000, 5000]);
  expect(await numbers({ q: sample.contactName })).toEqual(first);
  expect(await numbers({ q: sample.contactName, page: '2' })).toEqual(second);
  expect(await numbers({ q: sample.contactName, tab: 'out' })).toEqual({ all: [1000, 1001, 1002], pages: 1 });
});

test('all orders of one client: in the same order, page by page, with the tabs, and nobody else', async () => {
  const { id: other } = await db.customer.create({ data: { name: 'Lina', email: 'lina@test.example' } });
  await given('NEW', 3, 1000);
  await given('DELIVERED', PAGE_SIZE, 2000);
  await given('NEW', 2, 3000, { customerId: other });
  const client = sample.customerId;
  const [first, second] = [await numbers({ client }), await numbers({ client, page: '2' })];
  expect([...first.all, ...second.all]).toEqual([...upwards(1000, 3), ...upwards(2000, PAGE_SIZE).reverse()]);
  expect([first.pages, second.pages]).toEqual([2, 2]);
  expect(await numbers({ client, tab: 'new' })).toEqual({ all: upwards(1000, 3), pages: 1 });
  expect(await numbers({ client: other })).toEqual({ all: [3000, 3001], pages: 1 });
  expect((await listOrders(readWhere({ client: other }))).count).toBe(2);
  expect(await numbers({ client: 'nobody' })).toEqual({ all: [], pages: 1 });
  expect((await numbers({ client: "' or 1=1" })).all).toHaveLength(PAGE_SIZE); // no id: the beginning
});

test('all: exactly one page still to do, and none at all', async () => {
  await given('PREPARING', PAGE_SIZE, 1000);
  await given('CANCELLED', 3, 2000);
  expect((await numbers()).all).toEqual(upwards(1000, PAGE_SIZE));
  expect((await numbers({ page: '2' })).all).toEqual([2002, 2001, 2000]);
  await db.order.deleteMany({ where: { status: 'PREPARING' } });
  expect(await numbers()).toEqual({ all: [2002, 2001, 2000], pages: 1 });
  await db.order.deleteMany();
  expect(await numbers()).toEqual({ all: [], pages: 1 });
});

test('a tab shows one status, and an address that makes no sense shows the beginning', async () => {
  await given('NEW', 2, 1000);
  await given('OUT_FOR_DELIVERY', 1, 2000);
  await given('AWAITING_PAYMENT', 1, 3000, { dueFrom: new Date(+NOW - HOUR) });
  expect((await numbers({ tab: 'new' })).all).toEqual([1000, 1001]);
  expect((await numbers({ tab: 'out' })).all).toEqual([2000]);
  expect((await numbers({ tab: 'done' })).all).toEqual([]);
  expect((await numbers()).all).toEqual([1000, 1001, 3000, 2000]); // 3000 waits for its payment, the team can take it on
  for (const wrong of [{ tab: 'toString' }, { page: '-1' }, { page: '1e9' }, { tab: ['new', 'out'] }]) {
    expect((await numbers(wrong)).all).toHaveLength(4);
  }
});

test('found by number, phone, name or email, also with Arabic digits', async () => {
  await given('NEW', 1, 481_042, { contactName: 'Omar Khalil', contactEmail: 'omar_k@example.com' });
  await given('DELIVERED', 1, 481_043, { contactName: 'عمر خليل', contactPhone: '+971559876543' });
  await given('NEW', 1, 481_044, {
    contactPhone: '+447911123456',
    recipientName: 'Lina',
    recipientPhone: '+971521112223',
  });
  const [omar, arabic, abroad] = [[481_042], [481_043], [481_044]];
  const cases: [string, number[]][] = [
    ['481042', omar],
    ['٤٨١٠٤٢', omar],
    ['0501234567', omar],
    ['050 123', omar],
    ['٠٥٠', omar],
    ['+971 50 123 4567', omar],
    ['00971501234567', omar],
    ['1234567', omar],
    ['0123', omar], // in the middle of a number a 0 is a 0
    ['055-987', arabic],
    ['7911', abroad],
    ['0521112223', abroad],
    ['OMAR', omar],
    ['omar_k@', omar],
    ['عمر', arabic],
    ['lina', abroad],
    ['omar%', []],
    ['nobody', []],
    ['99999999999999999999', []],
  ];
  for (const [q, found] of cases) expect((await numbers({ q })).all, q).toEqual(found);
});

test('all that nobody has begun, for the mark and the sound: none may look new because another one was begun', async () => {
  await given('NEW', 120, 1000);
  await given('PREPARING', 1, 5000);
  const news = await getNewNumbers();
  expect(news).toHaveLength(120);
  expect(news[0]).toBe(1119); // the newest first
});

test('what the team notes for itself is on its own page, and never on the one of the customer', async () => {
  const { user } = await invite('mona@test.example', 'staff');
  const { id, number, token } = await givenOrder([line(await givenItem(100))]);
  expect(await addNote(db, 'nobody-knows', 'Call first', user.id, NOW)).toEqual({
    ok: false,
    error: { code: 'NOT_FOUND' },
  });
  expect(await addNote(db, id, 'Call first', user.id, NOW)).toEqual({ ok: true });
  const forTeam = await getOrderForTeam(number);
  expect(forTeam?.events.at(-1)).toMatchObject({ type: 'NOTE', message: 'Call first', actor: { name: user.name } });
  const forCustomer = await getOrderByToken(token, NOW);
  expect(forCustomer?.events.map(({ type }) => type)).toEqual(['STATUS']);
  expect(JSON.stringify(forCustomer)).not.toContain('Call first');
  await removePeople();
});
