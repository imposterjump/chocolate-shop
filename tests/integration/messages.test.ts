import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as team from '@/server/actions/admin/orders';
import { sendOrder } from '@/server/actions/checkout';
import { cancelOrder } from '@/server/actions/order';
import { finishDemoPayment, payInCash } from '@/server/actions/payment';
import { db } from '@/server/db';
import { tellLater } from '@/server/notifications/later';
import { tellAbout } from '@/server/notifications/send';
import { toSendAgain } from '@/server/rules/messages';
import { linkCustomer } from '@/server/services/customers';
import { expireUnpaidOrders, startPayment } from '@/server/services/payments';
import { invite, password, removePeople, signIn } from './people';
import { openPost } from './post';
import { closeShop, givenItem, givenOrder, givenShop, line, orderInput, PICKUP, readOrder, SARA } from './shop';

// Who is told what, in which language, and what happens when a mail server does not want to

const browser = vi.hoisted(() => ({ cookie: '' }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: browser.cookie, 'x-forwarded-for': '198.51.100.9' }),
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock('next/cache', () => ({ refresh: () => {} }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

let post: Awaited<ReturnType<typeof openPost>> | undefined;
let box: { id: string };
beforeEach(async () => {
  browser.cookie = '';
  await givenShop({ email: 'shop@test.example', teamLocale: 'en' });
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  box = await givenItem(100, { stock: 100 });
  vi.mocked(tellLater).mockClear();
});
afterEach(async () => {
  await post?.close();
  post = undefined;
});
afterAll(async () => {
  await closeShop();
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

const sent = () => (post?.letters ?? []).map(({ to, subject }) => [to, subject]).sort();
const history = async (id: string) =>
  (await readOrder(id)).events
    .filter(({ type }) => type === 'NOTIFICATION')
    .map(({ message, failed }) => (failed ? `${message}!` : message))
    .sort();
const told = () => vi.mocked(tellLater).mock.calls;
const asStaff = async () => {
  await invite('mona@test.example', 'staff', password);
  browser.cookie = (await signIn('mona@test.example')).cookie;
};
const HOUR = 60 * 60_000;
/** The actions take the time of this moment, so its own has to lie ahead of us. */
const ahead = { dueFrom: new Date(Date.now() + 30 * HOUR), dueUntil: new Date(Date.now() + 33 * HOUR) };

test('a new order: the customer in the language of the order, the shop in its own', async () => {
  post = await openPost();
  const { id, number } = await givenOrder([line(box)], { locale: 'ar' });
  await tellAbout(id, 'placed');
  expect(sent()).toEqual([
    [SARA.email, `استلمنا طلبك رقم ${number}`],
    ['shop@test.example', expect.stringMatching(new RegExp(`^New order ${number}, .+, 130 AED$`))],
  ]);
  expect(await history(id)).toEqual(['received', 'team']);
});

test('whoever has an account is told in the language that was chosen there', async () => {
  post = await openPost();
  const { user } = await invite(SARA.email.replace('example.com', 'test.example'), 'customer', password);
  await linkCustomer(db, user.id, 'en');
  const { id: customerId } = await db.customer.findUniqueOrThrow({ where: { userId: user.id } });
  const { id, number } = await givenOrder([line(box)], { locale: 'ar' });
  await db.order.update({ where: { id }, data: { customerId, status: 'OUT_FOR_DELIVERY' } });
  await tellAbout(id, 'way');
  expect(sent()).toEqual([[SARA.email, `Your order ${number} is on its way`]]);
});

test('a pickup has its own words, and what is not true any more is not said', async () => {
  post = await openPost();
  const { id, number } = await givenOrder([line(box)], { to: PICKUP });
  await db.order.update({ where: { id }, data: { status: 'OUT_FOR_DELIVERY' } });
  await tellAbout(id, 'ready');
  await tellAbout(id, 'way'); // it waits at the branch
  await db.order.update({ where: { id }, data: { status: 'CANCELLED' } });
  await tellAbout(id, 'placed');
  await tellAbout(id, 'ready');
  await tellAbout('nobody-knows', 'placed');
  expect(sent()).toEqual([[SARA.email, `Your order ${number} is ready`]]);
});

test('no mail server: the order stands, the team sees it and sends the message again', async () => {
  const { id, number } = await givenOrder([line(box)]);
  await tellAbout(id, 'placed');
  expect(await history(id)).toEqual(['received!', 'team!']);
  expect((await readOrder(id)).status).toBe('NEW');

  post = await openPost();
  expect(await team.sendMessage({ id, message: 'received' })).toMatchObject({ error: { code: 'NOT_ALLOWED' } });
  await asStaff();
  expect(await team.sendMessage({ id, message: 'received' })).toEqual({ ok: true, data: undefined });
  expect(sent()).toEqual([[SARA.email, `We have your order ${number}`]]);
  const order = await readOrder(id);
  expect(toSendAgain(order)).toEqual([
    { message: 'received', failed: false },
    { message: 'team', failed: true },
  ]);
  expect(order.events.at(-1)).toMatchObject({ type: 'NOTIFICATION', by: 'TEAM', message: 'received', failed: false });
  expect(await team.sendMessage({ id, message: 'delivered' })).toMatchObject({ error: { code: 'NOT_FOUND' } });
  expect(await team.sendMessage({ id, message: 'x' as 'way' })).toMatchObject({ error: { code: 'VALIDATION' } });
});

test('the address of the customer is refused: that stays visible although the shop got its own', async () => {
  post = await openPost({ refuses: SARA.email });
  const { id } = await givenOrder([line(box)]);
  await tellAbout(id, 'placed');
  expect(await history(id)).toEqual(['received!', 'team']);
  expect(toSendAgain(await readOrder(id))).toEqual([{ message: 'received', failed: true }]);
});

test('a mail server that says nothing is given up after ten seconds, also by what waits for a connection', async () => {
  post = await openPost({ isSilent: true });
  const ids: string[] = [];
  for (let n = 1; n <= 6; n++) {
    const contact = { ...SARA, phone: `+97150999000${n}`, email: `n${n}@example.com` };
    ids.push((await givenOrder([line(box)], { contact })).id); // twelve mails in the end, for five connections
  }
  const start = Date.now();
  await Promise.all(ids.map((id) => tellAbout(id, 'placed')));
  expect(Date.now() - start).toBeGreaterThan(9_000);
  expect(Date.now() - start).toBeLessThan(12_500);
  for (const id of ids) expect(await history(id)).toEqual(['received!', 'team!']);
  await post.close();
  post = await openPost(); // it is well again, and so are the connections
  await tellAbout(ids[0] ?? '', 'placed');
  expect(post.letters).toHaveLength(2);
});

test('the timer has nobody who waits for an answer: there the message goes out at once', async () => {
  const real = await vi.importActual<typeof import('@/server/notifications/later')>('@/server/notifications/later');
  post = await openPost();
  const { id } = await givenOrder([line(box)]);
  real.tellLater(id, 'placed');
  await expect.poll(() => history(id)).toEqual(['received', 'team']);
});

test('ordered in cash: told once, also when the same order is sent twice', async () => {
  const { to, contact, ...rest } = await orderInput([line(box)]);
  const order = { ...rest, details: { to, contact }, timeSeen: { from: ahead.dueFrom, until: ahead.dueUntil } };
  const input = order as Parameters<typeof sendOrder>[0];
  vi.useFakeTimers({ now: new Date('2026-12-28T10:00:00Z'), toFake: ['Date'] });
  const again = { ...input, timeSeen: rest.timeSeen };
  const [first, second] = [await sendOrder(again), await sendOrder(again)];
  vi.useRealTimers();
  expect([first.ok, second.ok]).toEqual([true, true]);
  const { id } = await db.order.findFirstOrThrow();
  expect(told()).toEqual([[id, 'placed']]);
});

/** A card order whose customer is on the page of the gateway. */
async function paying(minutes = 30) {
  const { id, token } = await givenOrder([line(box)], { payment: 'CARD' });
  await db.order.update({ where: { id }, data: { ...ahead, paymentExpiresAt: new Date(Date.now() + 60_000) } });
  await startPayment(db, token, new Date());
  await db.order.update({ where: { id }, data: { paymentExpiresAt: new Date(Date.now() + minutes * 60_000) } });
  return { id, token };
}

test('paid by card: told when the money is there, and once, although it is reported twice', async () => {
  const { id, token } = await paying();
  await finishDemoPayment({ token, result: 'FAILED' });
  expect(told()).toEqual([]);
  await finishDemoPayment({ token, result: 'PAID' });
  await finishDemoPayment({ token, result: 'PAID' });
  expect(told()).toEqual([[id, 'placed']]);
});

test('never paid, or given up before: nobody hears of it. Changed to cash: it is an order now', async () => {
  const over = await paying(-1);
  await expireUnpaidOrders(db, new Date());
  expect((await readOrder(over.id)).status).toBe('CANCELLED');
  const { token } = await paying();
  expect(await cancelOrder({ token })).toMatchObject({ ok: true });
  expect(told()).toEqual([]);
  const cash = await paying();
  expect(await payInCash({ token: cash.token })).toMatchObject({ ok: true });
  expect(told()).toEqual([[cash.id, 'placed']]);
});

test('the team takes on what was never paid: only now the customer hears of it', async () => {
  const { id } = await paying();
  await asStaff();
  const move = { id, expected: 'AWAITING_PAYMENT', to: 'NEW', tell: true } as const;
  expect(await team.moveOrder(move)).toMatchObject({ ok: true });
  expect(told()).toEqual([[id, 'received']]);
});

test('cancelled by the customer', async () => {
  const { id, token } = await givenOrder([line(box)]);
  await cancelOrder({ token });
  await cancelOrder({ token }); // it is gone already
  expect(told()).toEqual([[id, 'withdrawn']]);
});

test('the team decides whether the customer is told', async () => {
  const { id } = await givenOrder([line(box)]);
  await db.order.update({ where: { id }, data: ahead });
  await asStaff();
  const move = (expected: 'NEW' | 'OUT_FOR_DELIVERY', to: 'OUT_FOR_DELIVERY' | 'NEW', tell: boolean, more = {}) =>
    team.moveOrder({ id, expected, to, tell, ...more });
  const days = await import('@/server/queries/times').then(({ getTimes }) => getTimes(new Date()));
  const when = days.delivery.first;
  if (!when) throw new Error('no time');
  const next = { when: { day: when.day, windowId: when.windowId } };
  expect(await move('NEW', 'OUT_FOR_DELIVERY', false)).toMatchObject({ ok: true });
  expect(await move('OUT_FOR_DELIVERY', 'NEW', false, next)).toMatchObject({ ok: true });
  expect(told()).toEqual([]);
  expect(await move('NEW', 'OUT_FOR_DELIVERY', true)).toMatchObject({ ok: true });
  expect(await move('NEW', 'OUT_FOR_DELIVERY', true)).toMatchObject({ ok: false }); // somebody was faster
  await db.order.update({ where: { id }, data: ahead });
  expect(await move('OUT_FOR_DELIVERY', 'NEW', true, next)).toMatchObject({ ok: true }); // only its time is news
  expect(told()).toEqual([
    [id, 'way'],
    [id, 'time'],
  ]);

  vi.mocked(tellLater).mockClear();
  await db.order.update({ where: { id }, data: ahead });
  const { updatedAt } = await readOrder(id);
  const details = { to: { emirate: 'DUBAI', area: 'Al Safa', line: 'Street 12' }, contact: SARA } as const;
  expect(await team.editOrder({ id, updatedAt, details, tell: true })).toMatchObject({ ok: true }); // the same time
  expect(told()).toEqual([]);
  const later = (await readOrder(id)).updatedAt;
  expect(await team.editOrder({ id, updatedAt: later, details, tell: true, ...next })).toMatchObject({ ok: true });
  expect(told()).toEqual([[id, 'time']]);
});
