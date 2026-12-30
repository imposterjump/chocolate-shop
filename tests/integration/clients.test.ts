import { afterAll, beforeEach, expect, test } from 'vitest';
import { PAGE_SIZE } from '@/lib/limits';
import { db } from '@/server/db';
import { getAccount } from '@/server/queries/account';
import { CLIENT_SORTS, countClients, getClient, listClients, listCodesToGive } from '@/server/queries/clients';
import { getDaysToMake, getToMake } from '@/server/queries/order-desk';
import { giveCode, takeCode } from '@/server/services/codes';
import { deleteAccount, linkCustomer } from '@/server/services/customers';
import { invite, password, removePeople } from './people';
import { closeShop, givenCode, givenItem, givenOrder, givenShop, line, NOW } from './shop';

// Who has ordered, and what the kitchen has to make for them

const DAY = 24 * 60 * 60_000;
let box: { id: string };
beforeEach(async () => {
  await givenShop();
  await removePeople();
  box = await givenItem(100, { stock: 1000 });
});
afterAll(async () => {
  await closeShop();
  await removePeople();
  await db.$disconnect();
});
const contact = (name: string, phone = '+971501234567') => ({ name, email: `${name}@test.example`, phone });
const order = (name: string, phone?: string) => givenOrder([line(box)], { contact: contact(name, phone) });
type Asked = Partial<Parameters<typeof listClients>[0]>;
const ask = (asked: Asked = {}) => listClients({ page: 1, q: '', sort: 'last', ...asked });
const list = async (asked?: Asked) => (await ask(asked)).clients;
const names = async (asked?: Asked) => (await list(asked)).map(({ name }) => name);

test('a cancelled order and one that waits for its payment are no money that was spent', async () => {
  const [open, cancelled, waiting] = [await order('sara'), await order('sara'), await order('sara')];
  await db.order.update({ where: { id: cancelled.id }, data: { status: 'CANCELLED' } });
  await db.order.update({
    where: { id: waiting.id },
    data: { status: 'AWAITING_PAYMENT', paymentMethod: 'CARD', paymentExpiresAt: new Date(+NOW + DAY) },
  });
  const [sara] = await list();
  expect(sara).toMatchObject({ name: 'sara', orders: 1, spentFils: open.totalFils, lastOrder: open.placedAt });
  expect((await getClient(open.customerId, 1))?.orders).toHaveLength(3); // but one sees all of them
});

test('whoever ordered last stands on top, and who has never ordered at the end', async () => {
  const [first, second] = [await order('sara'), await order('omar')];
  await db.order.update({ where: { id: first.id }, data: { placedAt: new Date(+NOW + DAY) } });
  await db.order.update({ where: { id: second.id }, data: { placedAt: NOW } });
  await db.customer.create({ data: { email: 'new@test.example', name: 'new' } });
  expect(await names()).toEqual(['sara', 'omar', 'new']);
  expect((await list()).at(-1)).toMatchObject({ orders: 0, spentFils: 0, lastOrder: null });
});

test('sorted by the last order, by how many there are and by what was spent, in both directions', async () => {
  const at = async ({ id }: { id: string }, days: number, totalFils = 0) => {
    await db.order.update({
      where: { id },
      data: { placedAt: new Date(+NOW + days * DAY), ...(totalFils && { totalFils }) },
    });
  };
  for (const days of [1, 2, 3]) await at(await order('sara'), days);
  await at(await order('omar', '+971509998876'), 5);
  await at(await order('lina', '+971509998877'), 4, 90_000_000);
  await db.customer.create({ data: { email: 'new@test.example', name: 'new' } });
  const sorts: [(typeof CLIENT_SORTS)[number], string[]][] = [
    ['last', ['omar', 'lina', 'sara', 'new']],
    ['-last', ['sara', 'lina', 'omar', 'new']], // who has never ordered stands at the end, whichever way round
    ['spent', ['lina', 'sara', 'omar', 'new']],
    ['-spent', ['new', 'omar', 'sara', 'lina']],
  ];
  for (const [sort, inOrder] of sorts) expect(await names({ sort })).toEqual(inOrder);
  expect((await names({ sort: 'orders' }))[0]).toBe('sara');
  expect((await names({ sort: 'orders' })).at(-1)).toBe('new');
  expect((await names({ sort: '-orders' }))[0]).toBe('new');
  expect((await names({ sort: '-orders' })).at(-1)).toBe('sara');
  expect(await names({ sort: 'spent', q: 'ar test' })).toEqual(['sara', 'omar']); // of those that were found
});

test('found by name, email and phone, however it is typed', async () => {
  await order('sara', '+971501112233');
  await order('omar_k', '+971509998877');
  for (const q of ['SAR', 'sara@test', '050 111', '٠٥٠١١١', '00971501112', '2233', '0111'])
    expect(await names({ q })).toEqual(['sara']);
  expect(await names({ q: 'r_k' })).toEqual(['omar_k']);
  for (const q of ['k example omar', 'omar_k 0509998877', '9998 OMAR']) expect(await names({ q })).toEqual(['omar_k']);
  expect(await names({ q: 'omar_k 0501112233' })).toEqual([]);
  for (const q of ['%', '_', "' OR 1=1 --", '\\']) expect(await names({ q })).toEqual(q === '_' ? ['omar_k'] : []);
});

test('an Arabic name is found however it is typed', async () => {
  await order('سارة أحمد', '+971501112233');
  await order('هدى فؤاد', '+971509998877');
  for (const q of ['ساره', 'احمد سارة', 'سَاره 050111']) expect(await names({ q }), q).toEqual(['سارة أحمد']);
  for (const q of ['هدي', 'فواد هدى']) expect(await names({ q }), q).toEqual(['هدى فؤاد']);
});

test('a guest who signs in later is one client, and a deleted account is none', async () => {
  const { customerId } = await order('sara');
  const { user } = await invite(contact('sara').email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  await order('sara');
  expect(await list()).toMatchObject([{ id: customerId, orders: 2 }]);
  expect(await countClients(new Date(), 30)).toMatchObject({ all: 1, fresh: 1 });
  await deleteAccount(db, user.id);
  expect(await ask()).toEqual({ clients: [], count: 0, page: 1, pages: 1 });
  expect(await countClients(new Date(), 30)).toMatchObject({ all: 0, fresh: 0 });
  expect(await getClient(customerId, 1)).toBeNull();
});

test('page by page, and new are those of the last 30 days', async () => {
  const now = new Date();
  const createdAt = (n: number) => new Date(+now - (n < 3 ? 29 : 31) * DAY - n);
  await db.customer.createMany({
    data: Array.from({ length: PAGE_SIZE + 5 }, (_, n) => ({
      ...contact(`client${n}`),
      createdAt: createdAt(n),
    })),
  });
  expect(await countClients(now, 30)).toEqual({ all: PAGE_SIZE + 5, fresh: 3 });
  const all = { count: PAGE_SIZE + 5, pages: 2 };
  for (const sort of CLIENT_SORTS) {
    expect(await ask({ sort })).toMatchObject(all);
    // None of them has ordered: then the newest stands on top, and nobody twice
    const both = [...(await names({ sort })), ...(await names({ sort, page: 2 }))];
    expect(both).toEqual(Array.from({ length: PAGE_SIZE + 5 }, (_, n) => `client${n}`));
  }
  expect(await ask({ page: 3 })).toEqual({ ...(await ask({ page: 2 })), page: 2 }); // the last one there is
  expect(await ask({ q: 'client test' })).toMatchObject(all); // a search goes on after fifty too
  expect(await names({ q: 'client test', page: 2 })).toHaveLength(5);
  expect(await ask({ q: 'client49' })).toMatchObject({ count: 1, pages: 1 });
});

test('a code that is given stands in the account at once, and only once', async () => {
  const { customerId: clientId } = await order('sara');
  const { user } = await invite(contact('sara').email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  const code = await givenCode('FORSARA', { assignedOnly: true });
  await givenCode('OFF', { isActive: false });
  await givenCode('OVER', { endsAt: new Date(+NOW - DAY) });
  expect((await listCodesToGive(clientId, NOW)).map(({ code }) => code)).toEqual(['FORSARA']);
  const twice = await Promise.all([1, 2].map(() => giveCode(db, { clientId, codeId: code.id })));
  expect(twice.map(({ ok }) => ok)).toEqual([true, true]);
  expect(await listCodesToGive(clientId, NOW)).toEqual([]);
  expect((await getAccount(user.id, NOW)).codes.map(({ code }) => code)).toEqual(['FORSARA']);
});

test('a code is taken back from one client only, and not while an order with it counts', async () => {
  const { id: codeId } = await givenCode('GOOD', { perCustomerLimit: 9 });
  const [sara, omar] = [(await order('sara')).customerId, (await order('omar', '+971509998876')).customerId];
  for (const clientId of [sara, omar]) await giveCode(db, { clientId, codeId });
  const uses = async (id: string) => (await getClient(id, 1))?.codes.map(({ discountCode: { _count } }) => _count);
  const take = () => takeCode(db, { clientId: sara, codeId });

  const used = await givenOrder([line(box)], { contact: contact('sara'), code: 'GOOD' });
  expect(await uses(sara)).toEqual([{ orders: 1 }]);
  expect(await uses(omar)).toEqual([{ orders: 0 }]); // only their own orders count
  expect(await take()).toEqual({ ok: false, error: { code: 'CODE_KEPT' } });
  expect(await uses(sara)).toHaveLength(1);

  await db.order.update({ where: { id: used.id }, data: { status: 'CANCELLED' } });
  expect(await uses(sara)).toEqual([{ orders: 0 }]);
  expect((await Promise.all([take(), take()])).map(({ ok }) => ok)).toEqual([true, true]);
  expect(await uses(sara)).toEqual([]);
  expect((await listCodesToGive(sara, NOW)).map(({ code }) => code)).toEqual(['GOOD']); // it can be given again
  expect(await uses(omar)).toHaveLength(1);
});

test('nobody gets a code that is off, and a deleted account gets none', async () => {
  const { customerId: clientId } = await order('sara');
  const { id: codeId } = await givenCode('OFF', { isActive: false });
  const refused = { ok: false, error: { code: 'NOT_FOUND' } };
  expect(await giveCode(db, { clientId, codeId })).toEqual(refused);
  const good = await givenCode('GOOD');
  expect(await giveCode(db, { clientId: 'nobody', codeId: good.id })).toEqual(refused);
  const { user } = await invite(contact('sara').email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  await deleteAccount(db, user.id);
  expect(await giveCode(db, { clientId, codeId: good.id })).toEqual(refused);
});

test('what to make: the new ones and those in preparation of one day, from midnight to midnight in Dubai', async () => {
  const day = '2027-02-10';
  let one = 0; // nobody may have that many open orders
  const at = (time: string) => new Date(`${time}:00+04:00`);
  const due = async (status: 'NEW' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'CANCELLED', time: string) => {
    const { id, number } = await order(`client${++one}`, `+97150123450${one}`);
    await db.order.update({ where: { id }, data: { status, dueFrom: at(time), dueUntil: at(time) } });
    return number;
  };
  await due('NEW', '2027-02-09T23:59');
  const late = await due('PREPARING', '2027-02-10T23:59');
  const early = await due('NEW', '2027-02-10T00:00');
  await due('OUT_FOR_DELIVERY', '2027-02-10T10:00');
  await due('CANCELLED', '2027-02-10T10:00');
  await due('NEW', '2027-02-11T00:00');
  expect((await getToMake(day)).map(({ number }) => number)).toEqual([early, late]);
  expect(await getDaysToMake()).toEqual(['2027-02-09', day, '2027-02-11']);
});
