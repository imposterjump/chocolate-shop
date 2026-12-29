import { generateKeyPairSync, verify } from 'node:crypto';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { appleSecret } from '@/server/apple-secret';
import { db } from '@/server/db';
import { invite, removePeople } from './people';
import { closeShop, givenShop } from './shop';

const GOOGLE = { GOOGLE_CLIENT_ID: 'an-id', GOOGLE_CLIENT_SECRET: 'a-secret' };
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const APPLE = {
  APPLE_CLIENT_ID: 'com.example.shop',
  APPLE_TEAM_ID: 'TEAM',
  APPLE_KEY_ID: 'KEY',
  APPLE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString().replaceAll('\n', '\\n'),
};
const NOTHING = { ...GOOGLE, ...APPLE, DEMO_SIGN_IN: '' };

/** The shop as it starts with these values in .env. */
async function start(values: Partial<Record<keyof typeof NOTHING, string>>) {
  vi.resetModules();
  for (const name of Object.keys(NOTHING)) vi.stubEnv(name, '');
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
  const { signInWays } = await import('@/server/queries/providers');
  return { ways: signInWays(), ...(await import('./people')) };
}
const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

const omar = { email: 'omar@example.com' }; // the customer of the demonstration
const clean = async () => {
  await db.customer.deleteMany({ where: { orders: { none: {} } } });
  await db.user.deleteMany({ where: omar });
  await removePeople();
};
beforeEach(async () => {
  await givenShop();
  await clean();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await closeShop();
  await clean();
  await db.$disconnect();
});

test('without keys there is no button, and nothing answers behind it', async () => {
  const { ways, call } = await start({});
  expect(ways).toEqual([]);
  for (const provider of ['google', 'apple']) {
    expect((await call('/sign-in/social', { provider, callbackURL: '/' })).status).toBe(404);
  }
  expect((await call('/sign-in/demo', {})).status).toBe(404);
});

test('the demonstration signs in one customer, also the second time, and gives way to Google', async () => {
  const { ways, call } = await start({ DEMO_SIGN_IN: 'true' });
  expect(ways).toEqual(['demo']);
  for (let n = 0; n < 2; n++) {
    const answer = await call('/sign-in/demo', {});
    expect(answer.status).toBe(200);
    const session = await call('/get-session', undefined, cookiesOf(answer));
    expect(await session.json()).toMatchObject({ user: { email: 'omar@example.com', role: 'customer' } });
  }
  expect((await start({ DEMO_SIGN_IN: 'true', ...GOOGLE })).ways).toEqual(['google']);
});

test('Google asks which account, and Apple gets a secret that it can check', async () => {
  const { ways, call } = await start({ ...GOOGLE, ...APPLE });
  expect(ways).toEqual(['google', 'apple']);
  const urlOf = async (provider: string) => {
    const answer = await call('/sign-in/social', { provider, callbackURL: '/' });
    return new URL(((await answer.json()) as { url: string }).url);
  };
  const google = await urlOf('google');
  expect(google.host).toBe('accounts.google.com');
  expect(google.searchParams.get('prompt')).toBe('select_account');
  expect(google.searchParams.get('redirect_uri')).toMatch(/\/api\/auth\/callback\/google$/);
  expect((await urlOf('apple')).host).toBe('appleid.apple.com');

  const now = new Date('2027-01-15T00:00:00Z');
  const secret = appleSecret({ clientId: 'shop', teamId: 'T', keyId: 'K', privateKey: APPLE.APPLE_PRIVATE_KEY }, now);
  const [head = '', body = '', signature = ''] = secret.split('.');
  const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString());
  expect(read(head)).toEqual({ alg: 'ES256', kid: 'K' });
  expect(read(body)).toMatchObject({ iss: 'T', sub: 'shop', aud: 'https://appleid.apple.com' });
  expect(read(body).exp - read(body).iat).toBeLessThan(15_777_000); // the longest Apple takes
  const key = { key: publicKey, dsaEncoding: 'ieee-p1363' as const };
  expect(verify('sha256', Buffer.from(`${head}.${body}`), key, Buffer.from(signature, 'base64url'))).toBe(true);
});

/** The whole way to Google and back. Only Google itself is played. */
async function throughGoogle(profile: { email: string; email_verified: boolean; sub?: string }, headers = {}) {
  const { call } = await start(GOOGLE);
  const begin = await call('/sign-in/social', {
    provider: 'google',
    callbackURL: '/en',
    errorCallbackURL: '/en/sign-in',
  });
  const { url } = (await begin.json()) as { url: string };
  const person = { sub: profile.email, name: 'Sara', ...profile };
  const idToken = `e30.${Buffer.from(JSON.stringify(person)).toString('base64url')}.x`;
  vi.stubGlobal('fetch', async () => Response.json({ access_token: 'token-of-google', id_token: idToken }));
  const state = new URL(url).searchParams.get('state');
  const back = await call(`/callback/google?code=code&state=${state}`, undefined, cookiesOf(begin), headers);
  vi.unstubAllGlobals();
  return { to: back.headers.get('location'), cookie: cookiesOf(back) };
}

test('whoever comes with Google is a customer, and the token of Google is not readable in our database', async () => {
  const { to, cookie } = await throughGoogle({ email: 'sara@test.example', email_verified: true });
  expect(to).toBe('/en');
  expect(cookie).toContain('session_token');
  const user = await db.user.findUniqueOrThrow({ where: { email: 'sara@test.example' }, include: { accounts: true } });
  expect(user).toMatchObject({ role: 'customer', emailVerified: true });
  expect(JSON.stringify(user.accounts)).not.toContain('token-of-google');
});

test('somebody known by email: a verified one opens the same account, an unverified one does not', async () => {
  const { user } = await invite('omar@test.example', 'customer');
  const accounts = () => db.account.count({ where: { userId: user.id } });
  const stranger = await throughGoogle({ email: 'omar@test.example', email_verified: false });
  expect(stranger.to).toContain('/en/sign-in?error=');
  expect(stranger.cookie).not.toMatch(/session_token=[^;]/);
  expect(await accounts()).toBe(0);

  expect((await throughGoogle({ email: 'omar@test.example', email_verified: true })).to).toBe('/en');
  expect(await accounts()).toBe(1);
});

test('an unproven email gets no account, so that its owner can still come', async () => {
  const email = 'vera@test.example';
  const stranger = await throughGoogle({ email, email_verified: false, sub: 'somebody else' });
  expect(stranger.to).toContain('/en/sign-in?error=');
  expect(stranger.cookie).not.toMatch(/session_token=[^;]/);
  expect(await db.user.count({ where: { email } })).toBe(0);
  expect((await throughGoogle({ email, email_verified: true })).to).toBe('/en');
});

test('the demonstration never becomes somebody of the team', async () => {
  await invite(omar.email, 'owner');
  const { call } = await start({ DEMO_SIGN_IN: 'true' });
  const answer = await call('/sign-in/demo', {});
  expect(answer.status).toBe(403);
  expect(cookiesOf(answer)).not.toContain('session_token');
});

test('half a key of Apple is said at the start', async () => {
  const half = start({ ...APPLE, APPLE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----' });
  await expect(half).rejects.toThrow(/Not a whole key[\s\S]*APPLE_PRIVATE_KEY/);
});
