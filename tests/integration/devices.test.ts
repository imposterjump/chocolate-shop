import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import type { Locale } from '@/i18n/routing';
import { IN_TEN_MINUTES } from '@/lib/limits';
import { addDevice, removeDevice } from '@/server/actions/admin/devices';
import { followOrder } from '@/server/actions/order';
import { db } from '@/server/db';
import { log } from '@/server/log';
import { tellAbout } from '@/server/notifications/send';
import { saveDevice } from '@/server/services/devices';
import { invite, password, removePeople, signIn } from './people';
import { openPost } from './post';
import { closeShop, givenItem, givenOrder, givenShop, line, SARA } from './shop';

// Which device hears about what, and that nothing private stands on a locked screen

const browser = vi.hoisted(() => ({ cookie: '', locale: 'en' }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: browser.cookie, 'x-forwarded-for': '198.51.100.9' }),
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock('next-intl/server', () => ({ getLocale: async () => browser.locale }));

type Note = { title: string; body?: string; url: string; tag: string; lang: string };
const service = vi.hoisted(() => ({
  told: [] as { device: string; note: Note }[],
  answers: {} as Record<string, number>,
}));
vi.mock('web-push', async (original) => {
  const real = (await original<{ default: typeof import('web-push') }>()).default;
  const sendNotification = async ({ endpoint }: { endpoint: string }, payload: string) => {
    const device = endpoint.split('/').at(-1) ?? '';
    const status = service.answers[device];
    if (status) throw new real.WebPushError('Received unexpected response code', status, {}, '', endpoint);
    service.told.push({ device, note: JSON.parse(payload) });
  };
  return { default: { ...real, sendNotification }, WebPushError: real.WebPushError };
});

const device = (name: string, host = 'fcm.googleapis.com') => ({
  endpoint: `https://${host}/fcm/send/${name}`,
  p256dh: 'p'.repeat(87),
  auth: 'a'.repeat(22),
});
const told = () => service.told.map(({ device, note }) => [device, note.title]).sort();
const saved = async () =>
  (await db.pushSubscription.findMany({ orderBy: { endpoint: 'asc' } })).map(({ endpoint, orderId, userId }) => [
    endpoint.split('/').at(-1),
    orderId ? 'order' : userId,
  ]);

let post: Awaited<ReturnType<typeof openPost>>;
let box: { id: string };
beforeEach(async () => {
  Object.assign(browser, { cookie: '', locale: 'en' });
  Object.assign(service, { told: [], answers: {} });
  await givenShop({ teamLocale: 'en' });
  await removePeople();
  await db.pushSubscription.deleteMany();
  await db.rateLimitBucket.deleteMany();
  box = await givenItem(100, { stock: 100 });
  post ??= await openPost();
});
afterAll(async () => {
  await post.close();
  await closeShop();
  await removePeople();
  await db.rateLimitBucket.deleteMany();
  await db.$disconnect();
});

const given = (locale: Locale = 'en') => givenOrder([line(box)], { locale });
const setStatus = (id: string, status: 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED') =>
  db.order.update({ where: { id }, data: { status } });
const asTeam = async (name: string, role: 'staff' | 'owner' = 'staff') => {
  const { user } = await invite(`${name}@test.example`, role, password);
  browser.cookie = (await signIn(`${name}@test.example`)).cookie;
  return user;
};

test('the customer hears when it leaves and when it has arrived, in the language of the page, and nothing private', async () => {
  const order = await given();
  browser.locale = 'ar';
  expect(await followOrder({ token: order.token, device: device('phone') })).toEqual({ ok: true, data: undefined });
  await tellAbout(order.id, 'placed'); // that stands on the page already
  expect(told()).toEqual([]);
  await setStatus(order.id, 'OUT_FOR_DELIVERY');
  await tellAbout(order.id, 'way');
  await setStatus(order.id, 'DELIVERED');
  await tellAbout(order.id, 'delivered');
  expect(service.told.map(({ note }) => note)).toEqual([
    {
      title: `طلبك رقم ${order.number} في الطريق إليك`,
      url: `/ar/orders/${order.token}`,
      tag: `order ${order.number}`,
      lang: 'ar',
      dir: 'rtl',
    },
    expect.objectContaining({ title: expect.stringContaining(String(order.number)), lang: 'ar' }),
  ]);
});

test('a new time is told with the time, and a cancelled order as such', async () => {
  const { id, token, number } = await given();
  await followOrder({ token, device: device('phone') });
  const ahead = { dueFrom: new Date(Date.now() + 30 * 3_600_000), dueUntil: new Date(Date.now() + 33 * 3_600_000) };
  await db.order.update({ where: { id }, data: ahead });
  await tellAbout(id, 'time');
  expect(service.told[0]?.note.title).toBe(`Your order ${number} has a new time`);
  expect(service.told[0]?.note.body).toMatch(/^Your order now arrives .+ between .+\.$/);
  await setStatus(id, 'CANCELLED');
  await tellAbout(id, 'cancelled');
  expect(service.told[1]?.note.title).toBe(`Your order ${number} was cancelled`);
});

test('the team hears of every new order and of one that its customer has cancelled, without name and amount', async () => {
  await asTeam('mona');
  expect(await addDevice(device('desk'))).toEqual({ ok: true, data: undefined });
  const { id, number, totalFils } = await given('ar');
  await tellAbout(id, 'placed');
  const [first] = service.told;
  expect(first?.note).toMatchObject({ title: `New order ${number}`, url: `/en/admin/orders/${number}` });
  expect(first?.note.body).toMatch(/^Due .+ between .+/);
  for (const word of [SARA.name, 'Al Safa', '1234567', String(totalFils / 100), 'AED'])
    expect(JSON.stringify(first?.note)).not.toContain(word);

  await setStatus(id, 'OUT_FOR_DELIVERY');
  await tellAbout(id, 'way'); // its own work is no news to it
  await setStatus(id, 'CANCELLED');
  await tellAbout(id, 'cancelled');
  expect(service.told).toHaveLength(1);
  await tellAbout(id, 'withdrawn');
  expect(service.told[1]?.note.title).toBe(`Order ${number} was cancelled by the customer`);
});

test('whoever is switched off, or is not of the team any more, hears nothing', async () => {
  const [off, gone] = [await asTeam('mona'), await asTeam('omar')];
  await saveDevice(db, device('off'), { userId: off.id }, 'en');
  await saveDevice(db, device('gone'), { userId: gone.id }, 'en');
  await db.user.update({ where: { id: off.id }, data: { banned: true } });
  await db.user.update({ where: { id: gone.id }, data: { role: 'customer' } });
  await tellAbout((await given()).id, 'placed');
  expect(told()).toEqual([]);
});

test('one device: two orders, the team as well, and the next of the team takes it over', async () => {
  const [one, two] = [await given(), await given()];
  for (const { token } of [one, two, two]) await followOrder({ token, device: device('shared') });
  await asTeam('mona');
  await addDevice(device('shared'));
  const omar = await asTeam('omar', 'owner');
  await addDevice(device('shared'));
  await addDevice(device('shared'));
  expect((await saved()).map(([, who]) => who).sort()).toEqual([omar.id, 'order', 'order'].sort());
  await setStatus(two.id, 'OUT_FOR_DELIVERY');
  await tellAbout(two.id, 'way');
  expect(told()).toEqual([['shared', `Your order ${two.number} is on its way`]]);
  expect(await removeDevice({ endpoint: device('shared').endpoint })).toMatchObject({ ok: true });
  expect((await saved()).map(([, who]) => who)).toEqual(['order', 'order']); // what it follows as a customer stays
});

test('nobody fills the table: ten devices for one order, the newest stay', async () => {
  const { id } = await given();
  for (let n = 10; n < 22; n++) await saveDevice(db, device(`d${n}`), { orderId: id }, 'en');
  expect((await saved()).map(([name]) => name)).toEqual(Array.from({ length: 10 }, (_, n) => `d${n + 12}`));
});

test('a device that is gone is forgotten, one that does not answer stays, and all others are told', async () => {
  const { id, token } = await given();
  for (const name of ['gone', 'lost', 'busy', 'well']) await followOrder({ token, device: device(name) });
  service.answers = { gone: 410, lost: 404, busy: 503 };
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  await setStatus(id, 'OUT_FOR_DELIVERY');
  await tellAbout(id, 'way');
  expect(told().map(([name]) => name)).toEqual(['well']);
  expect((await saved()).map(([name]) => name)).toEqual(['busy', 'well']);
  expect(error).toHaveBeenCalledOnce();
  expect(JSON.stringify(error.mock.lastCall)).not.toContain('googleapis'); // the address is a secret of the device
  error.mockRestore();
});

test('only the services of the browsers are ever called', async () => {
  const { token } = await given();
  const follow = (endpoint: string) => followOrder({ token, device: { ...device('x'), endpoint } });
  for (const host of [
    'fcm.googleapis.com',
    'web.push.apple.com',
    'updates.push.services.mozilla.com',
    'wns2-par02p.notify.windows.com',
  ])
    expect(await follow(device('x', host).endpoint), host).toMatchObject({ ok: true });
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/x',
    'https://localhost/x',
    'https://127.0.0.1/x',
    'https://169.254.169.254/latest/meta-data',
    'https://[::1]/x',
    'https://fcm.googleapis.com.evil.example/x',
    'https://fcm.googleapis.com@evil.example/x',
    'https://evil.example/fcm.googleapis.com/x',
    'https://evil.example/#.push.apple.com/',
    'https://evil.example\\.push.apple.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://storage.googleapis.com/x',
    'https://push.apple.com.evil.example/x',
    'https://evilpush.apple.com/x',
    'https://fcm.googleapis.com/a\u0000b', // the database cannot hold it
    `https://fcm.googleapis.com/${'x'.repeat(1000)}`,
    '',
  ])
    expect(await follow(endpoint), endpoint).toMatchObject({ error: { code: 'VALIDATION' } });
  for (const wrong of [{ p256dh: 'p' }, { auth: '' }, { auth: 'a'.repeat(23) }])
    expect(await followOrder({ token, device: { ...device('x'), ...wrong } })).toMatchObject({ ok: false });
});

test('nobody makes up device after device', async () => {
  const { token } = await given();
  const follow = (name: string) => followOrder({ token, device: device(name) });
  expect(await follow('one')).toMatchObject({ ok: true });
  await db.rateLimitBucket.updateMany({ data: { count: IN_TEN_MINUTES.device * 100 } }); // on this PC
  expect(await follow('two')).toEqual({ ok: false, error: { code: 'RATE_LIMITED' } });
  expect((await saved()).map(([name]) => name)).toEqual(['one']);
});

test('an order that is over, or that nobody knows, cannot be followed', async () => {
  const { id, token } = await given();
  await setStatus(id, 'CANCELLED');
  for (const one of [token, 'x'.repeat(token.length)])
    expect(await followOrder({ token: one, device: device('phone') })).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  expect(await saved()).toEqual([]);
});
