import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { auth } from '@/server/auth';
import { db } from '@/server/db';
import { log } from '@/server/log';
import { sendMail } from '@/server/notifications/mail';
import { call, invite, password, removePeople, signIn, tokenIn } from './people';
import { haveSettings } from './settings';

vi.mock('@/server/notifications/mail', () => ({ sendMail: vi.fn(async () => {}) }));

const people = { owner: 'owner@test.example', staff: 'staff@test.example', stranger: 'stranger@test.example' };

beforeAll(async () => {
  await removePeople();
  await haveSettings();
});
beforeEach(() => db.rateLimit.deleteMany());
afterAll(async () => {
  await removePeople();
  await db.$disconnect();
});

const roleOf = async (email: string) => (await db.user.findUnique({ where: { email } }))?.role;

test('nobody can sign up with a password, not even by asking to be the owner', async () => {
  const response = await call('/sign-up/email', { email: people.stranger, name: 'X', password, role: 'owner' });
  expect(response.status).toBe(400);
  expect(await roleOf(people.stranger)).toBeUndefined();
});

/** Asks for the link and reads it from the email. */
async function askForLink(email: string) {
  vi.mocked(sendMail).mockClear();
  const answer = await call('/request-password-reset', { email });
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalledOnce(), 10_000); // the first one is slow on a busy PC
  const [to, mail] = vi.mocked(sendMail).mock.lastCall ?? [];
  expect(to).toBe(email);
  return { token: tokenIn(mail?.text), answer: await answer.text() };
}

test('an invited person sets the first password through the link, and the link works only once', async () => {
  const { user } = await invite(people.staff, 'staff');
  expect(await db.account.count({ where: { userId: user.id } })).toBe(0);

  const { token } = await askForLink(people.staff);
  expect((await call('/reset-password', { newPassword: password, token })).status).toBe(200);
  expect((await signIn(people.staff)).status).toBe(200);
  expect((await call('/reset-password', { newPassword: 'somebody-elses-password', token })).status).toBe(400);

  // Whoever is signed in somewhere else is out with the next password
  const next = await askForLink(people.staff);
  expect((await call('/reset-password', { newPassword: password, token: next.token })).status).toBe(200);
  expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
});

test('the link ends after 24 hours', async () => {
  const { token } = await askForLink(people.staff);
  const link = { where: { identifier: `reset-password:${token}` } };
  const { expiresAt } = await db.verification.findFirstOrThrow(link);
  expect(Math.round((expiresAt.getTime() - Date.now()) / 60_000)).toBe(24 * 60);
  await db.verification.updateMany({ ...link, data: { expiresAt: new Date(Date.now() - 1000) } });
  expect((await call('/reset-password', { newPassword: 'somebody-elses-password', token })).status).toBe(400);
  expect((await signIn(people.staff)).status).toBe(200);
});

test('after 30 days one signs in again, however often the shop was used meanwhile', async () => {
  const theirs = { where: { user: { email: people.staff } } };
  await db.session.deleteMany(theirs);
  const headers = new Headers({ cookie: (await signIn(people.staff)).cookie });
  const expiresAt = new Date(Date.now() + 48 * 3_600_000); // signed in 28 days ago
  await db.session.updateMany({ ...theirs, data: { expiresAt } });
  expect(await auth.api.getSession({ headers })).toMatchObject({ user: { email: people.staff } });
  expect(await db.session.findFirst(theirs)).toMatchObject({ expiresAt });
});

test('nobody learns whether an email belongs to the team, and customers get no password', async () => {
  await invite(people.stranger, 'customer');
  const { answer } = await askForLink(people.staff);
  vi.mocked(sendMail).mockClear();
  for (const email of [people.stranger, 'nobody@test.example']) {
    expect(await (await call('/request-password-reset', { email })).text()).toBe(answer);
  }
  await new Promise((done) => setTimeout(done, 200));
  expect(sendMail).not.toHaveBeenCalled();

  // Signing in: the same words, and about the same time, because a password is worked out for nobody too
  const tries = [];
  for (const email of [people.staff, 'nobody@test.example']) {
    const began = performance.now();
    const response = await call('/sign-in/email', { email, password: 'not-the-right-one' });
    tries.push({ status: response.status, text: await response.text(), time: performance.now() - began });
  }
  const [known, unknown] = tries;
  expect(unknown).toMatchObject({ status: known?.status, text: known?.text });
  expect(unknown?.time).toBeGreaterThan((known?.time ?? 0) / 4);
});

test('the answer does not wait for the mail server, and is the same when that is off', async () => {
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  const { answer } = await askForLink(people.staff);
  const ask = async () => (await call('/request-password-reset', { email: people.staff })).text();
  vi.mocked(sendMail).mockImplementationOnce(() => new Promise(() => {}));
  expect(await ask()).toBe(answer);
  vi.mocked(sendMail).mockRejectedValueOnce(new Error(`550 <${people.staff}>: User unknown`));
  expect(await ask()).toBe(answer);
  await vi.waitFor(() => expect(error).toHaveBeenCalledOnce(), 10_000);
  expect(JSON.stringify(error.mock.lastCall)).toContain('User unknown');
  expect(JSON.stringify(error.mock.lastCall)).not.toContain(people.staff);
  error.mockRestore();
});

test('what breaks while somebody signs in or changes the own name does not bring it into the log', async () => {
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  const { cookie } = await signIn(people.staff);
  expect((await call('/update-user', { name: { first: 'Sara Khan' } }, cookie)).status).toBe(500);
  expect(JSON.stringify(error.mock.calls)).toContain('PrismaClientValidationError');
  expect(JSON.stringify(error.mock.calls)).not.toContain('Sara Khan');
  error.mockRestore();
});

// `services/team.ts` manages people, and keeps the last owner. These addresses of the library know nothing of that
test('nobody manages people through the library, not even the owner, and nobody gets another role', async () => {
  await invite(people.owner, 'owner', password);
  const { id: userId } = await db.user.findUniqueOrThrow({ where: { email: people.owner } });
  for (const email of [people.staff, people.owner]) {
    await db.rateLimit.deleteMany();
    const { cookie } = await signIn(email);
    for (const [path, body] of Object.entries({
      'set-role': { userId, role: 'staff' },
      'ban-user': { userId },
      'unban-user': { userId },
      'remove-user': { userId },
      'update-user': { userId, data: { name: 'X' } },
      'set-user-password': { userId, newPassword: password },
      'create-user': { email: people.stranger, name: 'X', password, role: 'owner' },
      'impersonate-user': { userId },
      'revoke-user-sessions': { userId },
      'list-user-sessions': { userId },
    }))
      expect((await call(`/admin/${path}`, body, cookie)).status, `${email} ${path}`).toBe(403);
    expect((await call('/admin/list-users?limit=5', undefined, cookie)).status).toBe(403);
    expect((await call('/update-user', { name: 'New name', role: 'owner' }, cookie)).status).toBe(400);
  }
  expect([await roleOf(people.staff), await roleOf(people.owner)]).toEqual(['staff', 'owner']);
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
