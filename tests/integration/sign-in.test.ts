import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { env } from '@/lib/env';
import { auth } from '@/server/auth';
import { db } from '@/server/db';

const people = { owner: 'owner@test.example', staff: 'staff@test.example', stranger: 'stranger@test.example' };
const password = 'a-long-test-password';

const cleanUp = async () => {
  await db.user.deleteMany({ where: { email: { endsWith: '@test.example' } } });
};
beforeAll(cleanUp);
beforeEach(() => db.rateLimit.deleteMany());
afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

/** Calls the sign-in address the way a browser does. */
const call = (path: string, body?: object, cookie = '') =>
  auth.handler(
    new Request(`${env.APP_URL}/api/auth${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', origin: env.APP_URL, cookie },
      body: body && JSON.stringify(body),
    }),
  );
const signIn = async (email: string) => {
  const response = await call('/sign-in/email', { email, password });
  const cookie = response.headers.getSetCookie().map((c) => c.split(';')[0]);
  return { status: response.status, cookie: cookie.join('; ') };
};
const invite = (email: string, role: 'owner' | 'staff', withPassword?: string) =>
  auth.api.createUser({ body: { email, name: email, role, password: withPassword, data: { emailVerified: true } } });
const roleOf = async (email: string) => (await db.user.findUnique({ where: { email } }))?.role;

test('nobody can sign up with a password, not even by asking to be the owner', async () => {
  const response = await call('/sign-up/email', { email: people.stranger, name: 'X', password, role: 'owner' });
  expect(response.status).toBe(400);
  expect(await roleOf(people.stranger)).toBeUndefined();
});

test('an invited person sets the first password through the link', async () => {
  const { user } = await invite(people.staff, 'staff');
  expect(await db.account.count({ where: { userId: user.id } })).toBe(0);

  await call('/request-password-reset', { email: people.staff, redirectTo: '/en/admin/login' });
  const link = await db.verification.findFirstOrThrow({ where: { value: user.id }, orderBy: { createdAt: 'desc' } });
  const token = link.identifier.replace('reset-password:', '');
  expect((await call('/reset-password', { newPassword: password, token })).status).toBe(200);
  expect((await signIn(people.staff)).status).toBe(200);
});

test('staff can neither manage people nor become the owner', async () => {
  const { cookie } = await signIn(people.staff);
  const { id } = await db.user.findUniqueOrThrow({ where: { email: people.staff } });
  expect((await call('/admin/list-users?limit=5', undefined, cookie)).status).toBe(403);
  expect((await call('/admin/set-role', { userId: id, role: 'owner' }, cookie)).status).toBe(403);
  expect((await call('/update-user', { name: 'New name', role: 'owner' }, cookie)).status).toBe(400);
  expect(await roleOf(people.staff)).toBe('staff');
});

test('the owner can switch an account off, which ends its sessions, but cannot act as someone else', async () => {
  await invite(people.owner, 'owner', password);
  const { cookie } = await signIn(people.owner);
  const { id } = await db.user.findUniqueOrThrow({ where: { email: people.staff } });
  expect((await call('/admin/impersonate-user', { userId: id }, cookie)).status).toBe(403);
  expect((await call('/admin/ban-user', { userId: id }, cookie)).status).toBe(200);
  expect(await db.session.count({ where: { userId: id } })).toBe(0);
  expect((await signIn(people.staff)).status).toBe(403);
});

test('many phones behind one mobile network can all sign in with Google', async () => {
  const answers = [];
  for (let i = 0; i < 10; i++) answers.push((await call('/sign-in/social', { provider: 'google' })).status);
  expect(answers).not.toContain(429);
});

test('guessing passwords is slowed down', async () => {
  const answers = [];
  for (let i = 0; i < 5; i++)
    answers.push((await call('/sign-in/email', { email: people.owner, password: `wrong-password-${i}` })).status);
  expect(answers[0]).toBe(401);
  expect(answers.at(-1)).toBe(429);
});
