import { env } from '@/lib/env';
import { auth } from '@/server/auth';
import { db } from '@/server/db';

// What the tests about people share. Everybody invented here has an address at test.example

export const password = 'a-long-test-password';

/** Calls the sign-in address the way a browser does. */
export const call = (path: string, body?: object, cookie = '', headers = {}) =>
  auth.handler(
    new Request(`${env.APP_URL}/api/auth${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', origin: env.APP_URL, cookie, ...headers },
      body: body && JSON.stringify(body),
    }),
  );

/** The secret in the link of an email about a password. */
export const tokenIn = (text = '') => /\/reset-password\/(\w+)\?/.exec(text)?.[1] ?? '';

export async function signIn(email: string) {
  const response = await call('/sign-in/email', { email, password });
  const cookie = response.headers.getSetCookie().map((c) => c.split(';')[0]);
  return { status: response.status, cookie: cookie.join('; ') };
}

export const invite = (email: string, role: 'owner' | 'staff' | 'customer', withPassword?: string) =>
  auth.api.createUser({ body: { email, name: email, role, password: withPassword, data: { emailVerified: true } } });

export async function removePeople() {
  await db.user.deleteMany({ where: { email: { endsWith: '@test.example' } } });
  await db.rateLimit.deleteMany();
}
