import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { env } from '@/lib/env';
import { Invitation } from '@/lib/settings';
import { db } from '@/server/db';
import { sendMail } from '@/server/notifications/mail';
import { getSettingsToEdit } from '@/server/queries/settings';
import { linkCustomer } from '@/server/services/customers';
import { changeMember, invite, sendLink, takeBack } from '@/server/services/team';
import { currentUser } from '@/server/session';
import * as people from './people';
import { haveSettings } from './settings';

// Who belongs to the team, and that an owner is always left (T13)

const browser = vi.hoisted(() => ({ cookie: '' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: browser.cookie }) }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));
vi.mock('@/server/notifications/mail', () => ({ sendMail: vi.fn(async () => {}) }));

const MONA = 'mona@test.example';
const OMAR = 'omar@test.example';
const [OWNER, OTHER] = ['owner@test.example', 'other@test.example'];

let owner = '';
beforeEach(async () => {
  await people.removePeople();
  // Whoever else owns this test database would be somebody who is left
  await db.user.updateMany({ where: { role: 'owner' }, data: { role: 'staff' } });
  await haveSettings();
  owner = (await people.invite(OWNER, 'owner', people.password)).user.id;
  vi.mocked(sendMail).mockClear();
});
afterAll(async () => {
  await people.removePeople();
  await db.$disconnect();
});

const asks = (name: string, email: string, role: 'owner' | 'staff' = 'staff') =>
  invite(db, Invitation.parse({ name, email, role }));
const one = (email: string) => db.user.findUniqueOrThrow({ where: { email } });
const team = async () => (await getSettingsToEdit(new Date())).team;

const PAGE = `${env.APP_URL}/en/admin/reset`;
/** Where the browser lands that opens the link of an email. */
const opened = async (token: string) =>
  (await people.call(`/reset-password/${token}?callbackURL=/en/admin/reset`)).headers.get('location');
/** The email that went out last: what it says it is, and the secret in its link. */
async function readMail(to: string) {
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalledOnce(), 10_000);
  const [address, mail] = vi.mocked(sendMail).mock.lastCall ?? [];
  vi.mocked(sendMail).mockClear();
  expect(address).toBe(to);
  const token = people.tokenIn(mail?.text);
  expect(mail?.text).toContain(`${env.APP_URL}/api/auth/reset-password/${token}?callbackURL=/en/admin/reset`);
  return { subject: mail?.subject, token };
}
const choosePassword = async (token: string) =>
  (await people.call('/reset-password', { newPassword: people.password, token })).status;
const enter = async (email: string) => {
  await db.rateLimit.deleteMany();
  const { status, cookie } = await people.signIn(email);
  browser.cookie = cookie;
  return status;
};

const INVITED = expect.stringMatching(/^You are now part of the .+ team$/);
const DONE = { ok: true, data: undefined };
const refused = (code: string) => ({ ok: false, error: { code } });

test('an invited person chooses a password and is in, and the next link is an ordinary one', async () => {
  expect(await asks(' Mona Khalil ', MONA)).toEqual(DONE);
  const mona = { name: 'Mona Khalil', email: MONA, role: 'staff', banned: false };
  expect(await team()).toContainEqual({ ...mona, id: expect.any(String), hasPassword: false });
  const { subject, token } = await readMail(MONA);
  expect(subject).toEqual(INVITED);
  expect(await opened(token)).toBe(`${PAGE}?token=${token}`);
  expect(await choosePassword(token)).toBe(200);
  expect(await opened(token)).toBe(`${PAGE}?error=INVALID_TOKEN`); // once is enough, and the page says so at once
  expect(await enter(MONA)).toBe(200);
  expect(await currentUser()).toMatchObject({ name: 'Mona Khalil', role: 'staff' });

  expect(await sendLink(db, (await one(MONA)).id)).toEqual(DONE);
  expect((await readMail(MONA)).subject).toBe('Choose a new password');
  expect(await team()).toContainEqual({ ...mona, id: expect.any(String), hasPassword: true });
});

test('invited twice, the second time in capitals: one person, one more link, and nothing else happens', async () => {
  await asks('Mona', MONA, 'owner');
  await choosePassword((await readMail(MONA)).token);
  await enter(MONA);
  expect(await asks('Somebody', 'MONA@Test.Example', 'staff')).toEqual({
    ok: true,
    data: { was: 'there', name: 'Mona', role: 'owner' },
  });
  expect((await readMail(MONA)).subject).toBe('Choose a new password');
  expect(await db.user.count({ where: { email: { equals: MONA, mode: 'insensitive' } } })).toBe(1);
  expect(await currentUser()).toMatchObject({ name: 'Mona', role: 'owner' });
});

test('a customer who works here from now on keeps the orders, gets a link, and has to sign in anew', async () => {
  const { user } = await people.invite(OMAR, 'customer', people.password);
  await enter(OMAR); // gives them their place among the customers
  expect(await asks('Omar', OMAR, 'owner')).toEqual(DONE);
  expect((await readMail(OMAR)).token).toBeTruthy();
  expect(await db.customer.count({ where: { userId: user.id } })).toBe(1);
  expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  await enter(OMAR);
  expect(await currentUser()).toMatchObject({ role: 'owner', name: OMAR }); // the name they gave themselves
});

test('whoever is switched off is out at once, comes in no more, and gets no link', async () => {
  const { user: mona } = await people.invite(MONA, 'staff', people.password);
  await enter(MONA);
  expect(await changeMember(db, mona.id, { banned: true })).toEqual(DONE);
  expect(await currentUser()).toBeNull();
  expect(await db.session.count({ where: { userId: mona.id } })).toBe(0);
  expect(await enter(MONA)).toBe(403);
  expect(await sendLink(db, mona.id)).toEqual(refused('NOT_FOUND'));
  await people.call('/request-password-reset', { email: MONA });
  await new Promise((done) => setTimeout(done, 200));
  expect(sendMail).not.toHaveBeenCalled();

  expect(await changeMember(db, mona.id, { banned: false })).toEqual(DONE);
  expect(await enter(MONA)).toBe(200);
  await changeMember(db, mona.id, { banned: true });
  // Invited again, she is wanted again, and it is said that this counts at once
  expect(await asks('Mona', MONA)).toEqual({ ok: true, data: { was: 'back', name: 'Mona', role: 'staff' } });
  expect(await one(MONA)).toMatchObject({ banned: false, name: 'Mona' });
});

test('a new role ends every sign-in, the same role ends none', async () => {
  const { user: mona } = await people.invite(MONA, 'staff', people.password);
  await enter(MONA);
  await changeMember(db, mona.id, { role: 'staff' });
  expect(await currentUser()).toMatchObject({ role: 'staff' });
  await changeMember(db, mona.id, { role: 'owner' });
  expect(await currentUser()).toBeNull();
});

test('T13: two owners who remove each other at the same moment, one is left', async () => {
  const other = (await people.invite(OTHER, 'owner', people.password)).user.id;
  for (let i = 0; i < 20; i++) {
    const news = i % 2 ? { banned: true } : { role: 'staff' as const };
    const answers = await Promise.all([changeMember(db, owner, news), changeMember(db, other, news)]);
    expect(answers).toContainEqual(DONE);
    expect(answers).toContainEqual(refused('LAST_OWNER'));
    expect(await db.user.count({ where: { role: 'owner', banned: false } })).toBe(1);
    await db.user.updateMany({ where: { id: { in: [owner, other] } }, data: { role: 'owner', banned: false } });
  }
});

test('the only owner cannot leave, on no way', async () => {
  const other = (await people.invite(OTHER, 'owner', people.password)).user.id;
  await db.user.update({ where: { id: other }, data: { banned: true } });
  const LAST = refused('LAST_OWNER');
  expect(await changeMember(db, owner, { role: 'staff' })).toEqual(LAST);
  expect(await changeMember(db, owner, { banned: true })).toEqual(LAST);
  expect(await one(OWNER)).toMatchObject({ role: 'owner', banned: false });
  expect(await changeMember(db, owner, { role: 'owner', banned: false })).toEqual(DONE); // nothing changes
});

test('an owner who was only invited is nobody who is left: that email may never arrive', async () => {
  await asks('Partner', OTHER, 'owner');
  expect(await changeMember(db, owner, { banned: true })).toEqual(refused('LAST_OWNER'));
  await choosePassword((await readMail(OTHER)).token);
  expect(await changeMember(db, owner, { banned: true })).toEqual(DONE);
});

test('whoever types the own email into the invitation gets a link, and stays what they are', async () => {
  await people.invite(OTHER, 'owner', people.password); // somebody would be left, so nothing else would stop it
  await enter(OWNER);
  expect(await asks('Me', OWNER, 'staff')).toEqual({ ok: true, data: { was: 'there', name: OWNER, role: 'owner' } });
  expect((await readMail(OWNER)).subject).toBe('Choose a new password');
  expect(await currentUser()).toMatchObject({ role: 'owner', name: OWNER });
});

test('an invitation is taken back: nobody is left of it, and its link leads nowhere', async () => {
  await asks('Mona', MONA, 'owner');
  const { token } = await readMail(MONA);
  const { id } = await one(MONA);
  expect(await takeBack(db, id)).toEqual(DONE);
  expect(await db.user.count({ where: { id } })).toBe(0);
  expect(await opened(token)).toBe(`${PAGE}?error=INVALID_TOKEN`);
  expect(await choosePassword(token)).toBe(400);
  expect(await takeBack(db, id)).toEqual(refused('NOT_FOUND')); // pressed twice
});

test('taken back, a customer is a customer again, with the orders and without the admin', async () => {
  const { user } = await people.invite(OMAR, 'customer');
  const google = { id: 'omar-google', accountId: 'omar', providerId: 'google', userId: user.id };
  await db.account.create({ data: google });
  await linkCustomer(db, user.id, 'en');
  await asks('Omar', OMAR, 'owner');
  const { token } = await readMail(OMAR);
  expect(await takeBack(db, user.id)).toEqual(DONE);
  expect(await one(OMAR)).toMatchObject({ role: 'customer', banned: false });
  expect(await db.customer.count({ where: { userId: user.id } })).toBe(1);
  expect(await choosePassword(token)).toBe(400);
});

test('whoever has chosen a password is in the team: nothing is left to take back', async () => {
  await asks('Mona', MONA);
  await choosePassword((await readMail(MONA)).token);
  expect(await takeBack(db, (await one(MONA)).id)).toEqual(refused('NOT_FOUND'));
  expect(await one(MONA)).toMatchObject({ role: 'staff' });
});

test('nobody else is touched here: customers and strangers', async () => {
  const { user } = await people.invite(OMAR, 'customer');
  for (const id of [user.id, 'nobody']) {
    expect(await changeMember(db, id, { banned: true })).toEqual(refused('NOT_FOUND'));
    expect(await changeMember(db, id, { banned: true, role: undefined })).toEqual(refused('NOT_FOUND')); // sent by hand
    expect(await sendLink(db, id)).toEqual(refused('NOT_FOUND'));
    expect(await takeBack(db, id)).toEqual(refused('NOT_FOUND'));
  }
  expect(await one(OMAR)).toMatchObject({ banned: false });
});
