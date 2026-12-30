import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { sendOrder } from '@/server/actions/checkout';
import { findOrder, forgetOrders } from '@/server/actions/order';
import { db } from '@/server/db';
import { getLatest, getMyOrders, getOrderByToken, knownHere } from '@/server/queries/orders';
import { linkCustomer } from '@/server/services/customers';
import {
  changeOrder,
  expireUnpaidOrders,
  giveBackPayment,
  recordPayment,
  startPayment,
} from '@/server/services/payments';
import { cancelByCustomer } from '@/server/services/status';
import { invite, password, removePeople, signIn } from './people';
import { closeShop, givenItem, givenOrder, givenShop, line, NOW, orderInput } from './shop';

// "My orders" without an account: what this device remembers, and that it shows nobody else's (FR-ORD-04, FR-HOM-01, 08)

const browser = vi.hoisted(() => ({ cookie: '', kept: new Map<string, string>() }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: browser.cookie, 'x-forwarded-for': '198.51.100.7' }),
  cookies: async () => ({
    get: (name: string) => (browser.kept.has(name) ? { value: browser.kept.get(name) } : undefined),
    set: (name: string, value: string) => browser.kept.set(name, value),
    delete: (name: string) => browser.kept.delete(name),
  }),
}));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

const HOUR = 60 * 60_000;
const contact = (name: string) => ({ name, email: `${name}@test.example`, phone: '+971501234567' });
let box: { id: string };
beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  browser.cookie = '';
  browser.kept.clear();
  await givenShop();
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  box = await givenItem(100, { stock: 100 });
});
afterAll(async () => {
  vi.useRealTimers();
  await closeShop();
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

/** "Place order" on this device. */
async function send(name = 'guest') {
  const { to, contact: who, ...order } = await orderInput([line(box)], { contact: contact(name) });
  const answer = await sendOrder({ ...order, details: { to, contact: who } } as Parameters<typeof sendOrder>[0]);
  if (!answer.ok) throw new Error(answer.error.code);
  return db.order.findUniqueOrThrow({ where: { token: answer.data.token } });
}
const list = async () => {
  const { running, earlier } = await getMyOrders(await knownHere());
  return { running: running.map(({ token }) => token), earlier: earlier.map(({ token }) => token) };
};
const latest = async (now = NOW) => getLatest(await knownHere(), now);
const change = (id: string, data: Parameters<typeof db.order.update>[0]['data']) =>
  db.order.update({ where: { id }, data });

test('two orders of a guest: both are there, the one that comes first on top, and nobody else sees them', async () => {
  const [first, second] = [await send(), await send()];
  await change(first.id, { dueFrom: new Date(+first.dueFrom + HOUR) });
  expect(await list()).toEqual({ running: [second.token, first.token], earlier: [] });
  await change(second.id, { status: 'DELIVERED' });
  expect(await list()).toEqual({ running: [first.token], earlier: [second.token] });

  browser.kept.clear(); // another device
  expect(await list()).toEqual({ running: [], earlier: [] });
  expect(await latest()).toEqual({ next: null, last: null });
});

test('the eleventh order: the oldest one is let go, and it is still in the shop', async () => {
  const tokens: string[] = [];
  for (let n = 0; n < 11; n++) {
    const somebody = { ...contact(`somebody-${n}`), phone: `+97150123400${n % 10}` };
    const { number, contactEmail, token } = await givenOrder([line(box)], { contact: somebody });
    await findOrder({ number: `${number}`, email: contactEmail });
    tokens.push(token);
  }
  expect([...(await list()).running].sort()).toEqual(tokens.slice(1).sort());
  expect(await db.order.count({ where: { token: tokens[0] } })).toBe(1);
});

test('found with its number: this device knows it from now on, once', async () => {
  const [own, other] = [await send(), await givenOrder([line(box)])];
  const find = (email: string) => findOrder({ number: `${other.number}`, email });
  expect(await find('omar@example.com')).toMatchObject({ ok: false });
  expect((await list()).running).toEqual([own.token]);
  for (let n = 0; n < 2; n++) expect(await find('sara@example.com')).toEqual({ ok: true, data: other.token });
  expect(browser.kept.get('orders')).toBe(`${other.token}.${own.token}`);
});

test('whatever somebody writes into the cookie, only the secret of an order opens one', async () => {
  const { id, number, token } = await givenOrder([line(box)]);
  for (const value of ['', '.', '...', id, `${number}`, `${token}x`, token.slice(1), `%00.${'a'.repeat(5000)}`]) {
    browser.kept.set('orders', value);
    expect(await list()).toEqual({ running: [], earlier: [] });
  }
  browser.kept.set('orders', `nobody..${token}.${token}`);
  expect((await list()).running).toEqual([token]);
});

test('"Forget these orders": this device alone, the orders stay', async () => {
  const { token } = await send();
  expect(await forgetOrders({})).toEqual({ ok: true, data: undefined });
  expect(await list()).toEqual({ running: [], earlier: [] });
  expect(await db.order.count({ where: { token } })).toBe(1);
});

test('signed in: the orders of the account, and what was ordered here before, each of them once', async () => {
  const guest = await send('office');
  const { user } = await invite(contact('sara').email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  browser.cookie = (await signIn(contact('sara').email)).cookie;
  const own = await send('sara');
  expect(browser.kept.get('orders')).toBe(guest.token); // the account remembers it, not the device
  browser.kept.set('orders', `${own.token}.${guest.token}`);
  const { running } = await list();
  expect([...running].sort()).toEqual([own.token, guest.token].sort());
});

test('given up at the card page: nobody has placed it, so no list shows it. Money that came too late did arrive', async () => {
  const card = async () => {
    const { id, token } = await givenOrder([line(box)], { payment: 'CARD' });
    await startPayment(db, token, NOW);
    const payment = await db.payment.findFirstOrThrow({ where: { orderId: id } });
    const report = (result: 'PAID' | 'FAILED') =>
      recordPayment(db, { provider: 'demo', ref: payment.providerRef, amountFils: 13000, result, now: NOW });
    return { token, report, payment };
  };
  const [back, over, declined, late, refunded] = [await card(), await card(), await card(), await card(), await card()];
  await expireUnpaidOrders(db, new Date(+NOW + HOUR), over.payment.orderId);
  await declined.report('FAILED');
  for (const { token } of [back, declined, late, refunded]) expect(await changeOrder(db, token, NOW)).toBe('FREE');
  for (const { report } of [late, refunded]) expect(await report('PAID')).toMatchObject({ outcome: 'REFUND_NEEDED' });
  const { user } = await invite(contact('owner').email, 'owner', password);
  expect(await giveBackPayment(db, refunded.payment.id, user.id, NOW)).toMatchObject({ ok: true });
  const cash = await givenOrder([line(box)]);
  await cancelByCustomer(db, cash.token, NOW);

  const all = [back, over, declined, late, refunded, cash].map(({ token }) => token);
  browser.kept.set('orders', all.join('.'));
  const { running, earlier } = await list();
  expect([...running, ...earlier].sort()).toEqual([late.token, refunded.token, cash.token].sort());
  expect(await latest()).toEqual({ next: null, last: null });
  for (const token of all) expect(await getOrderByToken(token, NOW)).toMatchObject({ status: 'CANCELLED' }); // its own page
});

test('the first page: the order that comes next, however late it is, and never one that nobody waits for', async () => {
  const [one, two] = [await send(), await send()];
  const next = async (now?: Date) => (await latest(now)).next;
  await change(one.id, { dueFrom: new Date(+one.dueFrom - 2 * HOUR), dueUntil: new Date(+one.dueFrom - HOUR) });
  expect(await next()).toMatchObject({ dueUntil: new Date(+one.dueFrom - HOUR) });
  expect(await next(new Date(+one.dueFrom + 99 * HOUR))).toMatchObject({ dueUntil: new Date(+one.dueFrom - HOUR) }); // late
  for (const status of ['DELIVERED', 'CANCELLED'] as const) {
    await change(one.id, { status });
    expect(await next()).toMatchObject({ dueUntil: two.dueUntil });
  }
  await change(two.id, { status: 'AWAITING_PAYMENT', paymentExpiresAt: new Date(+NOW + 1000) });
  expect(await next()).toMatchObject({ status: 'AWAITING_PAYMENT' });
  expect(await next(new Date(+NOW + 1000))).toBeNull(); // its time is over, and nobody has let it go yet
});

test('the first page: the last order that has arrived, to have it again', async () => {
  const [one, two, three] = [await send(), await send(), await send()];
  const last = async () => (await latest()).last?.token;
  expect(await last()).toBeUndefined();
  const placed = (hours: number) => new Date(+NOW + hours * HOUR);
  await change(one.id, { status: 'DELIVERED', placedAt: placed(2) });
  await change(two.id, { status: 'DELIVERED', placedAt: placed(1) });
  await change(three.id, { status: 'CANCELLED', placedAt: placed(3) });
  expect(await last()).toBe(one.token);
});
