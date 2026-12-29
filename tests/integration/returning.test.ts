import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { getQuote } from '@/server/actions/cart';
import { sendOrder } from '@/server/actions/checkout';
import { repeatLast, repeatOrder } from '@/server/actions/order';
import { db } from '@/server/db';
import { getKnown } from '@/server/queries/account';
import { getLastOrder, getRunningOrder } from '@/server/queries/orders';
import { linkCustomer } from '@/server/services/customers';
import { invite, password, removePeople, signIn } from './people';
import { closeShop, givenCode, givenItem, givenOrder, givenShop, HOME, line, NOW, orderInput, PICKUP } from './shop';

// What the shop knows about somebody who comes back, and that it tells nobody else (P4A-05)

const browser = vi.hoisted(() => ({ cookie: '', kept: new Map<string, string>() }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: browser.cookie, 'x-forwarded-for': '198.51.100.7' }),
  cookies: async () => ({
    get: (name: string) => (browser.kept.has(name) ? { value: browser.kept.get(name) } : undefined),
    set: (name: string, value: string) => browser.kept.set(name, value),
  }),
}));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

const HOUR = 60 * 60_000;
const OFFER = { emirates: ['DUBAI', 'SHARJAH'] as ('DUBAI' | 'SHARJAH')[], branches: [{ id: 'quoz' }] };
const contact = (name: string) => ({ name, email: `${name}@test.example`, phone: '+971501234567' });
let extras: { ribbon: string; card: string };
let box: { id: string; slug: string };

async function customer(name: string) {
  const { user } = await invite(contact(name).email, 'customer', password);
  await linkCustomer(db, user.id, 'en');
  const { cookie } = await signIn(contact(name).email);
  const { id: customerId } = await db.customer.findUniqueOrThrow({ where: { userId: user.id } });
  return { id: user.id, cookie, customerId };
}
beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  browser.cookie = '';
  browser.kept.clear();
  extras = await givenShop();
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  box = await givenItem(165, { stock: 40 });
});
afterAll(async () => {
  vi.useRealTimers();
  await closeShop();
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

test('the checkout knows the person from the account and the address from the last delivery', async () => {
  const sara = await customer('sara');
  const known = (offer = OFFER) => getKnown(sara.id, offer);
  const me = { name: 'sara@test.example', email: 'sara@test.example' };
  expect(await known()).toEqual({ ...me, phone: '', isPickup: false, branchId: null });

  const to = { ...HOME, emirate: 'SHARJAH' as const, note: 'Ring twice' };
  const recipient = { name: 'Lina', phone: '+971551234567' };
  await givenOrder([line(box)], { to, contact: contact('sara') });
  const gift = { to: { ...HOME, area: 'Jumeirah' }, contact: { ...contact('sara'), recipient } };
  await givenOrder([line(box)], gift); // its address belongs to Lina
  expect((await known()).phone).toBe(''); // whoever only typed the email of an account changes nothing in it
  await db.customer.update({ where: { id: sara.customerId }, data: { phone: '+971501234567' } });
  const home = { emirate: 'SHARJAH', area: 'Al Safa', line: 'Street 12, Villa 3' };
  const first = await known();
  expect(first).toMatchObject({ ...me, ...home, phone: '+971 50 123 4567', isPickup: false, branchId: null });
  expect(JSON.stringify(first)).not.toMatch(/Lina|Jumeirah|55 123|Ring/); // nothing about the receiver or the driver

  vi.setSystemTime(+NOW + HOUR);
  const pickup = await givenOrder([line(box)], { to: PICKUP, contact: contact('sara') });
  await db.order.update({ where: { id: pickup.id }, data: { placedAt: new Date(+NOW + HOUR) } });
  expect(await known()).toMatchObject({ ...home, isPickup: true, branchId: 'quoz' });
  expect(await known({ ...OFFER, branches: [{ id: 'other' }] })).toMatchObject({ isPickup: true, branchId: null });
  expect(await known({ ...OFFER, branches: [] })).toMatchObject({ isPickup: false, branchId: null });
  const closed = await known({ ...OFFER, emirates: ['DUBAI'] });
  expect(Object.keys(closed)).not.toContain('emirate'); // and never its street with another emirate
  expect(closed.area ?? closed.line).toBeUndefined();

  await db.order.updateMany({ data: { status: 'CANCELLED' } });
  expect(await known()).toEqual({ ...me, phone: '+971 50 123 4567', isPickup: false, branchId: null });
  await db.customer.update({ where: { id: sara.customerId }, data: { name: 'Sara Ahmed', phone: null } });
  expect(await known()).toMatchObject({ name: 'Sara Ahmed', phone: '' });
  expect(await getKnown('somebody', OFFER)).toEqual({});
});

const send = async (more: Parameters<typeof orderInput>[1]) => {
  const { to, contact, ...order } = await orderInput([line(box)], more);
  const answer = await sendOrder({ ...order, details: { to, contact } } as Parameters<typeof sendOrder>[0]);
  return answer.ok ? db.order.findUniqueOrThrow({ where: { token: answer.data.token } }) : answer.error.code;
};

test('ordered while signed in: it is in the account whatever email was typed, and the browser keeps nothing', async () => {
  const sara = await customer('sara');
  browser.cookie = sara.cookie;
  const order = await send({ contact: contact('office') });
  expect(order).toMatchObject({ customerId: sara.customerId, contactEmail: 'office@test.example' });
  expect(browser.kept.has('last_order')).toBe(false);
  browser.cookie = '';
  const guest = await send({ contact: contact('guest') });
  expect(guest).not.toMatchObject({ customerId: sara.customerId });
  expect(browser.kept.get('last_order')).toBe((guest as { token: string }).token);
});

test('the team orders like a guest, and so does somebody whose session has ended meanwhile', async () => {
  const { user } = await invite('mona@test.example', 'staff', password);
  browser.cookie = (await signIn('mona@test.example')).cookie;
  const own = await send({ contact: contact('mona') });
  expect(own).toMatchObject({ contactEmail: 'mona@test.example' });
  const who = (order: typeof own) =>
    db.customer.findUnique({ where: { id: (order as { customerId: string }).customerId } });
  expect(await who(own)).toMatchObject({ userId: null });
  expect(await db.customer.count({ where: { userId: user.id } })).toBe(0);

  const sara = await customer('sara');
  browser.cookie = sara.cookie;
  await db.session.deleteMany({ where: { userId: sara.id } }); // while the checkout was open
  const late = await send({ contact: contact('lina') });
  expect(late).toMatchObject({ contactName: 'lina', contactEmail: 'lina@test.example' });
  expect(await who(late)).toMatchObject({ userId: null });
});

test('a code of one customer counts for them alone, in the cart and in the order', async () => {
  const sara = await customer('sara');
  const { id: discountCodeId } = await givenCode('FORSARA', { assignedOnly: true });
  await db.customerCode.create({ data: { customerId: sara.customerId, discountCodeId } });
  const ask = async () => {
    const answer = await getQuote({ lines: [line(box)], isPickup: false, code: 'forsara' });
    return answer.ok ? (answer.data.code?.failure?.code ?? answer.data.discountFils) : answer.error.code;
  };
  expect(await ask()).toBe('CODE_NOT_YOURS');
  expect(await send({ contact: contact('omar'), code: 'FORSARA' })).toBe('CODE_NOT_YOURS');
  browser.cookie = sara.cookie;
  expect(await ask()).toBe(1650);
  const { totalFils } = await db.order.findFirstOrThrow({ where: { id: (await givenOrder([line(box)])).id } });
  expect(await send({ code: 'FORSARA', totalSeenFils: totalFils - 1650 })).toMatchObject({ discountFils: 1650 });
});

const repeat = async (id: string) => {
  const answer = await repeatOrder({ id });
  return answer.ok ? answer.data : answer.error.code;
};

test('order it again: with every word that was typed and the price of today', async () => {
  const sara = await customer('sara');
  const wish = {
    inscription: 'Lina',
    extras: [{ extraId: extras.ribbon }, { extraId: extras.card, text: 'With love' }],
  };
  const { id, token } = await givenOrder([line(box, 2, wish)], { contact: contact('sara') });
  await db.product.update({ where: { id: box.id }, data: { priceFils: 20_000 } });
  const same = { productId: box.id, quantity: 2, ...wish, seenFils: 21_800 };

  expect(await repeat(id)).toBe('NOT_ALLOWED'); // nobody is signed in
  browser.cookie = (await customer('omar')).cookie;
  expect(await repeat(id)).toBe('NOT_FOUND'); // it belongs to somebody else
  browser.cookie = sara.cookie;
  const answer = await repeat(id);
  expect(answer).toMatchObject({ lines: [same], last: { slug: box.slug, hasPlaque: true }, gone: '' });

  browser.cookie = '';
  expect(await repeatLast({})).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  browser.kept.set('last_order', token);
  expect(await repeatLast({})).toMatchObject({ ok: true, data: { lines: [same] } });
});

test('order it again: what is gone is named, and the rest comes along', async () => {
  const sara = await customer('sara');
  browser.cookie = sara.cookie;
  const [old, plain] = [await givenItem(100, { nameEn: 'Old Box' }), await givenItem(50, { nameEn: 'Plain Box' })];
  const all = [{ extraId: extras.ribbon }, { extraId: extras.card, text: 'Hi' }];
  const { id } = await givenOrder([line(old), line(plain, 1, { inscription: 'Omar', extras: all })], {
    contact: contact('sara'),
  });
  await db.product.delete({ where: { id: old.id } });
  await db.product.update({ where: { id: plain.id }, data: { hasPlaque: false } });
  await db.extra.update({ where: { id: extras.card }, data: { isAvailable: false } });
  const answer = await repeat(id);
  if (typeof answer === 'string') throw new Error(answer);
  expect(answer.lines).toHaveLength(1);
  expect(answer.lines[0]).toMatchObject({ productId: plain.id, extras: [{ extraId: extras.ribbon }], seenFils: 6000 });
  expect(answer.lines[0]?.inscription).toBeUndefined();
  expect(answer.gone).toBe('Old Box, Card, “Omar”');

  await db.product.update({ where: { id: plain.id }, data: { stock: 0 } });
  expect(await repeat(id)).toEqual({ lines: [], last: undefined, gone: 'Old Box, Plain Box' });
});

test('the landing page: of all their orders the one that is due next, and otherwise the last that arrived', async () => {
  const sara = await customer('sara');
  const hers = { contact: contact('sara') };
  const later = await givenOrder([line(box)], hers);
  const morning = { day: '2026-12-29', windowId: 'morning' };
  await db.storeSettings.update({ where: { id: 1 }, data: { deliveryHoursAhead: 1 } });
  const next = await givenOrder([line(box)], { ...hers, when: morning });
  const guest = await givenOrder([line(box)], { contact: contact('guest'), when: morning });
  const running = async (known: Parameters<typeof getRunningOrder>[0]) => (await getRunningOrder(known, NOW))?.id;
  expect(await running({ userId: sara.id })).toBe(next.id);
  expect(await running({ token: guest.token })).toBe(guest.id);
  expect(await running({})).toBeUndefined(); // a stranger never sees anybody's
  expect(await getLastOrder({})).toBeNull();
  expect(await getLastOrder({ userId: sara.id })).toBeNull(); // nothing has arrived yet

  await db.order.update({ where: { id: next.id }, data: { status: 'DELIVERED' } });
  expect(await running({ userId: sara.id })).toBe(later.id);
  expect(await getLastOrder({ userId: sara.id })).toMatchObject({ id: next.id, contactName: 'sara' });
  await db.order.update({ where: { id: later.id }, data: { dueFrom: new Date(+NOW + 80 * HOUR) } });
  expect(await running({ userId: sara.id })).toBeUndefined(); // too early to talk about
});
