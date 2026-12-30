import { afterAll, beforeEach, expect, test } from 'vitest';
import type { z } from 'zod';
import { PAGE_SIZE } from '@/lib/limits';
import { db } from '@/server/db';
import { listCodes, listHolders } from '@/server/queries/codes';
import { CodeInput, saveCode } from '@/server/services/codes';
import { closeShop, givenItem, givenOrder, givenShop, line } from './shop';

beforeEach(async () => {
  await givenShop();
  await db.discountCode.deleteMany();
});
afterAll(async () => {
  await closeShop();
  await db.discountCode.deleteMany();
  await db.$disconnect();
});

type Input = z.input<typeof CodeInput>;
const EID: Input = {
  id: 'eid',
  code: 'eid15',
  type: 'PERCENT',
  value: 15,
  maxDiscountFils: 6000,
  minSubtotalFils: 0,
  firstDay: '2027-03-10',
  lastDay: '2027-03-12',
  usageLimit: null,
  perCustomerLimit: 1,
  assignedOnly: false,
  isActive: true,
};
const save = (more: Partial<Input> = {}) => saveCode(db, CodeInput.parse({ ...EID, ...more }));

test('its days are days in Dubai, and the last one counts to its end', async () => {
  expect(await save()).toEqual({ ok: true, data: undefined });
  expect(await db.discountCode.findMany()).toMatchObject([
    {
      id: 'eid',
      code: 'EID15',
      startsAt: new Date('2027-03-09T20:00:00Z'),
      endsAt: new Date('2027-03-12T19:59:59.999Z'),
    },
  ]);
});

test('sent twice it is there once, and saved again it is changed', async () => {
  await save();
  await save();
  await save({ type: 'FIXED', value: 2500, firstDay: null, isActive: false });
  expect(await db.discountCode.findMany()).toMatchObject([
    { type: 'FIXED', value: 2500, maxDiscountFils: null, startsAt: null, isActive: false },
  ]);
});

test('two codes never have the same name', async () => {
  await save();
  const taken = { ok: false, error: { code: 'VALIDATION', field: 'code' } };
  expect(await save({ id: 'other', code: 'Eid 15' })).toEqual(taken);
  await save({ id: 'other', code: 'OTHER' });
  expect(await save({ id: 'other' })).toEqual(taken);
  expect(await db.discountCode.count()).toBe(2);
});

test.each<[string, Partial<Input>]>([
  ['code', { code: 'A-B-C' }],
  ['value', { value: 101 }],
  ['value', { type: 'FIXED', value: 2510 }],
  ['value', { value: 0 }],
  ['maxDiscountFils', { maxDiscountFils: 0 }],
  ['minSubtotalFils', { minSubtotalFils: -25 }],
  ['lastDay', { lastDay: '2027-03-09' }],
  ['lastDay', { lastDay: '2027-02-30' }],
  ['firstDay', { firstDay: '0001-01-01' }],
  ['usageLimit', { usageLimit: 0 }],
  ['perCustomerLimit', { perCustomerLimit: 0 }],
])('the server refuses a wrong %s by itself: %o', (field, more) => {
  const { error } = CodeInput.safeParse({ ...EID, ...more });
  expect(error?.issues[0]?.path).toEqual([field]);
});

test('used and given away: the orders that are not cancelled', async () => {
  await save({ firstDay: null, lastDay: null, perCustomerLimit: 9 });
  await save({ id: 'other', code: 'OTHER', isActive: false });
  const box = await givenItem(100, { stock: 9 });
  const orders = [];
  for (let n = 0; n < 3; n++) orders.push(await givenOrder([line(box)], { code: 'EID15' }));
  await db.order.update({ where: { id: orders[0]?.id }, data: { status: 'CANCELLED' } });
  expect(await listCodes()).toMatchObject([
    { code: 'EID15', used: 2, givenFils: 3000 },
    { code: 'OTHER', used: 0, givenFils: 0 }, // switched off: at the end
  ]);
});

test('the page of a code names who has it, whoever got it last first, one page of them and how many there are', async () => {
  await save();
  await save({ id: 'other', code: 'OTHER' });
  expect(await listHolders('eid')).toEqual({ clients: [], count: 0 });
  const people = Array.from({ length: PAGE_SIZE + 2 }, (_, n) => ({
    id: `client${n}`,
    name: `Client ${n}`,
    email: `${n}@test.example`,
  }));
  await db.customer.createMany({ data: people });
  await db.customerCode.createMany({
    data: people.map(({ id }, n) => ({ customerId: id, discountCodeId: 'eid', addedAt: new Date(2027, 0, 1, 0, n) })),
  });
  await db.customerCode.create({ data: { customerId: 'client0', discountCodeId: 'other' } });
  const { clients, count } = await listHolders('eid');
  expect(clients).toHaveLength(PAGE_SIZE);
  expect(clients[0]).toEqual({ id: 'client51', name: 'Client 51' });
  expect(count).toBe(52);
  expect(await listHolders('other')).toEqual({ clients: [{ id: 'client0', name: 'Client 0' }], count: 1 });
});
