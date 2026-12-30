import { afterAll, beforeEach, expect, test } from 'vitest';
import type { OrderStatus } from '@/generated/prisma/enums';
import { atDubai } from '@/lib/dates';
import { PAGE_SIZE } from '@/lib/limits';
import { readWhere } from '@/lib/order-desk';
import { db } from '@/server/db';
import { getNewNumbers, getOrderForTeam, listOrders } from '@/server/queries/order-desk';
import { getOrderByToken } from '@/server/queries/orders';
import { addNote } from '@/server/services/status';
import { invite, removePeople } from './people';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, PICKUP } from './shop';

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
  const { id: _, search: __, items: ___, events: ____, ...order } = sample;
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
  const { orders, pages } = await listOrders(readWhere(where), NOW);
  return { all: orders.map(({ number }) => number), pages };
};
const upwards = (from: number, count: number) => Array.from({ length: count }, (_, n) => from + n);

test('all: what is still to do by the time it is due, then what is over, across the pages', async () => {
  await given('NEW', 60, 1000);
  await given('DELIVERED', 60, 2000);
  const pages = [];
  for (const page of ['1', '2', '3']) pages.push(await numbers({ page }));
  expect(pages.map(({ all }) => all.length)).toEqual([PAGE_SIZE, PAGE_SIZE, 20]);
  expect(pages[0]?.pages).toBe(3);
  const delivered = upwards(2000, 60).reverse(); // the newest first
  expect(pages.flatMap(({ all }) => all)).toEqual([...upwards(1000, 60), ...delivered]);
});

test('all: what has to be made stands before what is on its way, in a search only if somebody asks for it', async () => {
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
  const q = sample.contactName;
  expect(await numbers({ q, sort: 'next' })).toEqual(first);
  expect(await numbers({ q, sort: 'next', page: '2' })).toEqual(second);
  expect(await numbers({ q, tab: 'out' })).toEqual({ all: [1002, 1001, 1000], pages: 1 }); // the newest first
});

test('all orders of one client: the newest first, page by page, with the tabs, and nobody else', async () => {
  const { id: other } = await db.customer.create({ data: { name: 'Lina', email: 'lina@test.example' } });
  await given('NEW', 3, 1000);
  await given('DELIVERED', PAGE_SIZE, 2000);
  await given('NEW', 2, 3000, { customerId: other });
  const client = sample.customerId;
  const [first, second] = [await numbers({ client }), await numbers({ client, page: '2' })];
  const all = [...first.all, ...second.all];
  expect(all.slice(0, PAGE_SIZE - 3)).toEqual(upwards(2003, PAGE_SIZE - 3).reverse());
  expect(all.slice(PAGE_SIZE - 3).toSorted()).toEqual([...upwards(1000, 3), ...upwards(2000, 3)]); // placed at the same moments
  expect([first.pages, second.pages]).toEqual([2, 2]);
  expect(await numbers({ client, tab: 'new' })).toEqual({ all: upwards(1000, 3).reverse(), pages: 1 });
  expect(await numbers({ client: other })).toEqual({ all: [3001, 3000], pages: 1 });
  expect((await listOrders(readWhere({ client: other }), NOW)).count).toBe(2);
  expect(await numbers({ client: 'nobody' })).toEqual({ all: [], pages: 1 });
  expect((await numbers({ client: "' or 1=1" })).all).toHaveLength(PAGE_SIZE); // no id: the beginning
});

test('a page that is gone, because colleagues have begun its orders, is the last one there is', async () => {
  await given('NEW', PAGE_SIZE + 1, 1000);
  const second = await listOrders(readWhere({ tab: 'new', page: '2' }), NOW);
  expect(second).toMatchObject({ page: 2, pages: 2, orders: [{ number: 1000 + PAGE_SIZE }] });
  await db.order.update({ where: { number: 1000 }, data: { status: 'PREPARING' } });
  const { page, pages, orders } = await listOrders(readWhere({ tab: 'new', page: '2' }), NOW);
  expect([page, pages, orders.map(({ number }) => number)]).toEqual([1, 1, upwards(1001, PAGE_SIZE)]);
  expect(await listOrders(readWhere({ tab: 'done', page: '7' }), NOW)).toMatchObject({ page: 1, pages: 1, orders: [] });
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

/** Orders without boxes that differ in what the list can be sorted and filtered by. */
async function several(orders: Record<number, object>) {
  const { id: _, search: __, items: ___, events: ____, ...order } = sample;
  await db.order.createMany({
    data: Object.entries(orders).map(([number, more]) => ({
      ...order,
      number: Number(number),
      token: `token-${number}`,
      idempotencyKey: `key-${number}`,
      ...more,
    })),
  });
}
const days = (n: number) => new Date(+NOW + n * 24 * HOUR);

test('sorted by when they are due, placed and delivered and by their total, each both ways', async () => {
  await several({
    1001: { dueFrom: days(1), placedAt: days(-1), totalFils: 300 },
    1002: { status: 'DELIVERED', dueFrom: days(-1), placedAt: days(-4), deliveredAt: days(-1), totalFils: 900 },
    1003: { status: 'DELIVERED', dueFrom: days(-3), placedAt: days(-5), deliveredAt: days(0), totalFils: 100 },
    1004: { status: 'CANCELLED', dueFrom: days(2), placedAt: days(-2), cancelledAt: days(-1), totalFils: 500 },
  });
  const cases: [string, number[]][] = [
    ['due', [1004, 1001, 1002, 1003]],
    ['-due', [1003, 1002, 1001, 1004]],
    ['placed', [1001, 1004, 1002, 1003]],
    ['-placed', [1003, 1002, 1004, 1001]],
    // Whichever way round: what has not arrived stands below, the newest first
    ['delivered', [1003, 1002, 1001, 1004]],
    ['-delivered', [1002, 1003, 1001, 1004]],
    ['total', [1002, 1004, 1001, 1003]],
    ['-total', [1003, 1001, 1004, 1002]],
    ['next', [1001, 1004, 1002, 1003]],
    ['toString', [1001, 1004, 1002, 1003]],
  ];
  for (const [sort, all] of cases) expect((await numbers({ sort })).all, sort).toEqual(all);
  expect((await numbers({ sort: '-total', tab: 'done' })).all).toEqual([1003, 1002]);
  expect((await numbers({ sort: 'delivered', tab: 'new' })).all).toEqual([1001]);
});

test('sorted across the pages, also where what has arrived ends in the middle of one', async () => {
  await given('NEW', PAGE_SIZE, 1000);
  await given('DELIVERED', 10, 2000);
  await db.$executeRaw`UPDATE "Order" SET "deliveredAt" = "placedAt" WHERE status = 'DELIVERED'`;
  const [first, second] = [await numbers({ sort: '-delivered' }), await numbers({ sort: '-delivered', page: '2' })];
  expect(first.pages).toBe(2);
  const others = upwards(1000, PAGE_SIZE).reverse();
  expect([...first.all, ...second.all]).toEqual([...upwards(2000, 10), ...others]);
});

test('due or placed on some days, which begin and end at midnight in Dubai', async () => {
  const [first, last] = [0, 24 * 60 - 1];
  const on = (due: string, dueMinute: number, placed: string, placedMinute: number) => ({
    dueFrom: atDubai(due, dueMinute),
    placedAt: atDubai(placed, placedMinute),
  });
  await several({
    1001: on('2026-12-27', last, '2026-12-21', last),
    1002: on('2026-12-28', first, '2026-12-22', first),
    1003: on('2026-12-28', last, '2026-12-28', first),
    1004: on('2026-12-29', first, '2026-11-29', first),
    1005: on('2027-01-03', last, '2026-11-28', last),
    1006: on('2027-01-04', first, '2026-09-30', first),
    1007: on('2027-01-05', first, '2026-09-29', last),
  });
  const cases: [string, number[]][] = [
    ['due-today', [1002, 1003]],
    ['due-tomorrow', [1004]],
    ['due-7', [1002, 1003, 1004, 1005]],
    ['placed-today', [1003]],
    ['placed-7', [1002, 1003]],
    ['placed-30', [1002, 1003, 1001, 1004]],
    ['placed-90', [1002, 1003, 1001, 1004, 1005, 1006]],
    ['yesterday', upwards(1001, 7)],
  ];
  for (const [date, all] of cases) expect((await numbers({ date })).all.toSorted(), date).toEqual(all.toSorted());
});

test('what is due leaves out what does not go out, unless its tab is open', async () => {
  const [open, over] = [
    ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'AWAITING_PAYMENT'],
    ['DELIVERED', 'CANCELLED'],
  ] as const;
  await several(Object.fromEntries([...open, ...over].map((status, n) => [1001 + n, { status, dueFrom: NOW }])));
  for (const date of ['due-today', 'due-7'])
    expect((await numbers({ date })).all.toSorted(), date).toEqual([1001, 1002, 1003, 1005]);
  expect((await listOrders(readWhere({ date: 'due-today' }), NOW)).count).toBe(4);
  expect((await numbers({ date: 'due-today', tab: 'cancelled' })).all).toEqual([1006]);
  expect((await numbers({ date: 'due-today', tab: 'waiting' })).all).toEqual([1004]);
  expect((await numbers({ date: 'placed-today' })).all).toHaveLength(6);
});

test('delivered on some days, the last one on top', async () => {
  const at = (day: string, minute: number) => ({ status: 'DELIVERED', deliveredAt: atDubai(day, minute) });
  const last = 24 * 60 - 1;
  await several({
    1001: at('2026-12-28', 0),
    1002: at('2026-12-28', last),
    1003: at('2026-12-27', last),
    1004: at('2026-12-22', 0),
    1005: at('2026-12-21', last),
    1006: at('2026-11-29', 0),
    1007: at('2026-11-28', last),
    1008: {},
  });
  const cases: [string, number[]][] = [
    ['delivered-today', [1002, 1001]],
    ['delivered-7', [1002, 1001, 1003, 1004]],
    ['delivered-30', [1002, 1001, 1003, 1004, 1005, 1006]],
  ];
  for (const [date, all] of cases) expect((await numbers({ date })).all, date).toEqual(all);
});

test('by where they go, and together with days, a tab, a client and a search', async () => {
  const pickup = await givenOrder([line(await givenItem(100))], { to: PICKUP });
  await several({
    1001: { totalFils: 100 },
    1002: { emirate: 'SHARJAH', totalFils: 200 },
    1003: { emirate: 'SHARJAH', totalFils: 300, status: 'PREPARING', placedAt: days(-40), contactName: 'Omar' },
  });
  const all = async (where: Parameters<typeof readWhere>[0]) => (await numbers(where)).all;
  expect(await all({ place: 'DUBAI' })).toEqual([1001]);
  expect(await all({ place: 'quoz' })).toEqual([pickup.number]);
  expect(await all({ place: 'nowhere' })).toEqual([]);
  expect(await all({ place: "' or 1=1" })).toHaveLength(4); // neither an emirate nor an id: the beginning
  expect(await all({ place: 'SHARJAH', sort: 'total' })).toEqual([1003, 1002]);
  expect(await all({ place: 'SHARJAH', date: 'placed-30' })).toEqual([1002]);
  expect(await all({ place: 'SHARJAH', tab: 'preparing' })).toEqual([1003]);
  expect(await all({ place: 'SHARJAH', q: 'omar', sort: '-total' })).toEqual([1003]);
  expect(await all({ place: 'DUBAI', q: 'omar' })).toEqual([]);
  expect(await all({ place: 'SHARJAH', client: sample.customerId, date: 'due-tomorrow' })).toHaveLength(2);
  expect((await listOrders(readWhere({ place: 'SHARJAH' }), NOW)).count).toBe(2);
});

test('found by several words in any order: names, area, address, number and phone', async () => {
  await several({
    1001: { contactName: 'Omar Khalil', area: 'Al Barsha', addressLine: 'Street 4, Villa 44' },
    1002: { contactName: 'Sara', contactPhone: '+971559876543', recipientName: 'Omar Haddad', area: 'Jumeirah' },
    1003: { contactName: 'عمر خليل', area: 'الصفا' },
  });
  const cases: [string, number[]][] = [
    ['omar khalil', [1001]],
    ['Khalil  OMAR', [1001]],
    ['omar', [1001, 1002]],
    ['barsha', [1001]],
    ['omar jumeirah', [1002]],
    ['villa 44', [1001]],
    ['omar 1002', [1002]],
    ['1001 omar', [1001]],
    ['omar 055987', [1002]],
    ['خليل عمر', [1003]],
    ['omar nobody', []],
    ['omar %', []],
  ];
  for (const [q, found] of cases) expect((await numbers({ q })).all.toSorted(), q).toEqual(found);
});

test('a name is found however it is typed, and by what it is since it was corrected', async () => {
  await several({
    1001: { contactName: 'سارة أحمد', recipientName: 'هدى رائد', area: 'الرؤية' },
    1002: { contactName: 'إسراء فؤاد', area: 'Ghayathi' },
    1003: { contactName: 'José Müller' },
  });
  const cases: [string, number[]][] = [
    ['ساره', [1001]],
    ['احمد ساره', [1001]],
    ['هدي رايد', [1001]],
    ['الرويه', [1001]],
    ['اسراء فواد', [1002]],
    ['إسـراء', [1002]],
    ['jose muller', [1003]],
    ['JOSÉ', [1003]],
  ];
  for (const [q, found] of cases) expect((await numbers({ q })).all, q).toEqual(found);
  await db.order.update({ where: { number: 1002 }, data: { contactName: 'منى فؤاد' } });
  expect((await numbers({ q: 'اسراء' })).all).toEqual([]);
  expect((await numbers({ q: 'مني' })).all).toEqual([1002]);
});

test('a search that finds more than one page', async () => {
  await given('DELIVERED', PAGE_SIZE + 5, 1000, { contactName: 'Omar' });
  await given('NEW', 5, 2000);
  const [first, second] = [await numbers({ q: 'omar' }), await numbers({ q: 'omar', page: '2' })];
  expect([...first.all, ...second.all]).toEqual(upwards(1000, PAGE_SIZE + 5).reverse()); // the newest first
  expect(first.pages).toBe(2);
});
