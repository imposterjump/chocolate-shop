import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import * as actions from '@/server/actions/account';
import { db } from '@/server/db';
import { getAccount } from '@/server/queries/account';
import { getClientName } from '@/server/queries/order-desk';
import { getMyOrders } from '@/server/queries/orders';
import { linkCustomer } from '@/server/services/customers';
import { call, invite, password, removePeople, signIn } from './people';
import { closeShop, givenCode, givenItem, givenOrder, givenShop, line, NOW, readOrder } from './shop';

// What belongs to an account, and that it belongs to nobody else

const browser = vi.hoisted(() => ({ cookie: '' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: browser.cookie }) }));
vi.mock('next/cache', () => ({ refresh: () => {} }));

const HOUR = 60 * 60_000;
const contact = (name: string) => ({ name, email: `${name}@test.example`, phone: '+971501234567' });
let box: { id: string };
/** Somebody who ordered as a guest, and then signs in with the same email. */
async function customer(name: string) {
  const order = await givenOrder([line(box)], { contact: contact(name) });
  const { user } = await invite(contact(name).email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  const { cookie } = await signIn(contact(name).email);
  return { id: user.id, cookie, order };
}
const clean = async () => {
  await removePeople();
  await db.pushSubscription.deleteMany();
};
beforeEach(async () => {
  browser.cookie = '';
  await givenShop();
  await clean();
  box = await givenItem(165, { stock: 1000 });
});
afterAll(async () => {
  await closeShop();
  await clean();
  await db.$disconnect();
});
/** What their page shows, on a device that remembers nothing. */
async function account({ id }: { id: string }, show = 10) {
  const about = await getAccount(id, NOW);
  return { ...about, ...(await getMyOrders({ customerId: about.customer?.id, tokens: [] }, show)) };
}

test('each sees only what is their own', async () => {
  const [sara, omar] = [await customer('sara'), await customer('omar')];
  const code = await givenCode('FORSARA', { assignedOnly: true });
  const { customerId } = sara.order;
  await db.customerCode.create({ data: { customerId, discountCodeId: code.id } });
  await db.order.create({ data: { ...(await copyOf(sara.order.id)), status: 'DELIVERED' } });

  const hers = await account(sara);
  expect(hers.running.map(({ id }) => id)).toEqual([sara.order.id]);
  expect(hers.earlier).toHaveLength(1);
  expect(hers.codes.map((one) => one.code)).toEqual(['FORSARA']);
  const his = await account(omar);
  expect(his.running.map(({ id }) => id)).toEqual([omar.order.id]);
  expect([his.earlier, his.codes]).toEqual([[], []]);
  expect(await account({ id: 'somebody' })).toEqual({
    customer: null,
    running: [],
    earlier: [],
    hasMore: false,
    codes: [],
  });
});

/** The same order once more, to have many of them without filling the shop. */
let next = 100_000;
async function copyOf(id: string) {
  const { id: _, search: __, ...order } = await db.order.findUniqueOrThrow({ where: { id } });
  const n = next++;
  return { ...order, number: n, token: `token-${n}`, idempotencyKey: `key-${n}` };
}

test('running ones by the time they are due, earlier ones ten at a time, the newest first', async () => {
  const sara = await customer('sara');
  const copy = await copyOf(sara.order.id);
  for (let n = 0; n < 12; n++) {
    const placedAt = new Date(+NOW - (n + 1) * HOUR);
    const status = n % 2 ? ('CANCELLED' as const) : ('DELIVERED' as const);
    await db.order.create({ data: { ...(await copyOf(sara.order.id)), status, placedAt } });
  }
  await db.order.create({ data: { ...copy, status: 'PREPARING', dueFrom: new Date(+copy.dueFrom - HOUR) } });
  const { running, earlier, hasMore } = await account(sara);
  expect(running.map(({ status }) => status)).toEqual(['PREPARING', 'NEW']);
  expect(earlier).toHaveLength(10);
  expect(hasMore).toBe(true);
  expect(earlier.map(({ placedAt }) => +placedAt)).toEqual(earlier.map((_, n) => +NOW - (n + 1) * HOUR));
  const all = await account(sara, 20);
  expect([all.earlier.length, all.hasMore]).toEqual([12, false]);
});

test('only codes that still work, whatever they ask of the cart', async () => {
  const { id, order } = await customer('sara');
  const give = async (name: string, more = {}) => {
    const { id: discountCodeId } = await givenCode(name, more);
    await db.customerCode.create({ data: { customerId: order.customerId, discountCodeId } });
    return discountCodeId;
  };
  await give('GOOD', { minSubtotalFils: 1_000_000, perCustomerLimit: 2 });
  await give('OFF', { isActive: false });
  await give('OLD', { endsAt: new Date(+NOW - 1) });
  await give('SOON', { startsAt: new Date(+NOW + 1) });
  const used = await give('USED');
  const full = await give('FULL', { usageLimit: 1 });
  await givenCode('NOTHERS', { assignedOnly: true });
  await db.order.update({ where: { id: order.id }, data: { discountCodeId: used } });
  const other = await customer('omar');
  await db.order.update({ where: { id: other.order.id }, data: { discountCodeId: full } });
  expect((await account({ id })).codes.map(({ code }) => code)).toEqual(['GOOD']);
  await db.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } }); // not used any more
  expect((await account({ id })).codes.map(({ code }) => code).sort()).toEqual(['GOOD', 'USED']);
});

test('name, mobile and language can be changed, and nothing else', async () => {
  const sara = await customer('sara');
  const mine = { name: ' Sara Ahmed ', phone: '050 765 4321', locale: 'ar' as const };
  expect(await actions.saveDetails(mine)).toEqual({ ok: false, error: { code: 'NOT_ALLOWED' } }); // nobody is signed in
  browser.cookie = sara.cookie;
  for (const [field, value] of [
    ['name', ' '],
    ['phone', '12'],
    ['locale', 'fr'],
  ]) {
    const answer = await actions.saveDetails({ ...mine, [field as string]: value });
    expect(answer).toEqual({ ok: false, error: { code: 'VALIDATION', field } });
  }
  const more = { ...mine, email: 'omar@test.example', userId: 'x' };
  expect(await actions.saveDetails(more)).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
  expect(await actions.saveDetails(mine)).toEqual({ ok: true, data: undefined });
  const { customer: now } = await account(sara);
  expect(now).toMatchObject({ name: 'Sara Ahmed', phone: '+971507654321', locale: 'ar', email: 'sara@test.example' });
  expect(await db.user.findUnique({ where: { id: sara.id } })).toMatchObject({ name: 'Sara Ahmed' });
  await actions.saveDetails({ ...mine, phone: ' ' });
  expect((await account(sara)).customer?.phone).toBeNull();
  expect(await readOrder(sara.order.id)).toMatchObject({ contactName: 'sara', contactPhone: '+971501234567' });
});

test('signed in, but the customer could not be linked then: saving the details does it now', async () => {
  const { user } = await invite(contact('sara').email, 'customer', password);
  await db.customer.deleteMany({ where: { userId: user.id } }); // the sign-in below must not find one
  browser.cookie = (await signIn(contact('sara').email)).cookie;
  await db.customer.deleteMany({ where: { userId: user.id } });
  expect(await actions.saveDetails({ name: 'Sara', phone: '', locale: 'ar' })).toEqual({ ok: true, data: undefined });
  expect(await db.customer.findUnique({ where: { userId: user.id } })).toMatchObject({ name: 'Sara', locale: 'ar' });
});

test('signing out: the orders that this device remembers are forgotten too', async () => {
  const { cookie } = await customer('sara');
  const answer = await call('/sign-out', {}, `${cookie}; orders=abc`);
  expect(answer.status).toBe(200);
  expect(answer.headers.getSetCookie().find((one) => one.startsWith('orders='))).toMatch(/Max-Age=0/i);
});

test('deleted: the sign-in, the codes and the devices are gone, and the order stays for the books', async () => {
  const [sara, omar] = [await customer('sara'), await customer('omar')];
  const { customerId } = sara.order;
  const code = await givenCode('FORSARA');
  await db.customerCode.create({ data: { customerId, discountCodeId: code.id } });
  const device = { endpoint: 'https://push.example', p256dh: 'x', auth: 'x' };
  await db.pushSubscription.create({ data: { ...device, orderId: sara.order.id } });
  await db.pushSubscription.create({ data: { ...device, orderId: omar.order.id } });
  const second = await signIn(contact('sara').email); // another device

  browser.cookie = sara.cookie;
  expect(await actions.deleteAccount({})).toEqual({ ok: true, data: undefined });
  for (const cookie of [sara.cookie, second.cookie]) {
    browser.cookie = cookie;
    expect(await actions.deleteAccount({})).toEqual({ ok: false, error: { code: 'NOT_ALLOWED' } });
  }
  expect(await db.user.count({ where: { id: sara.id } })).toBe(0);
  expect(await db.customerCode.count()).toBe(0);
  expect((await db.pushSubscription.findMany()).map(({ orderId }) => orderId)).toEqual([omar.order.id]);
  const left = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
  expect(left).toMatchObject({ userId: null, name: '–', phone: null });
  expect(JSON.stringify(left)).not.toMatch(/sara/i);
  expect(await getClientName(customerId)).toBeNull(); // the list of the team says "1 order", not "1 order of –"
  const kept = { status: 'NEW', contactName: 'sara', contactEmail: 'sara@test.example' }; // it goes on
  expect(await readOrder(sara.order.id)).toMatchObject(kept);
  expect((await account(omar)).running).toHaveLength(1);

  // Signing in again with the same email begins anew
  const { user } = await invite(contact('sara').email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  expect(await account(user)).toMatchObject({ customer: { name: contact('sara').email }, running: [], earlier: [] });
});

test('nobody of the team can delete themselves here', async () => {
  const { user } = await invite('owner@test.example', 'owner', password);
  browser.cookie = (await signIn('owner@test.example')).cookie;
  expect(await actions.deleteAccount({})).toEqual({ ok: false, error: { code: 'NOT_ALLOWED' } });
  expect(await db.user.count({ where: { id: user.id } })).toBe(1);
});
