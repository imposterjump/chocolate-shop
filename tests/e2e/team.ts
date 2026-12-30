import { randomInt, randomUUID } from 'node:crypto';
import type { APIRequest } from '@playwright/test';
import { hashPassword } from 'better-auth/crypto';
import { db } from './database';

export type Role = 'owner' | 'staff' | 'customer';

/** Where the sign-in of the run is kept: test.use({ storageState: stateOf('staff') }) */
export const stateOf = (role: Role) => `test-results/${role}.json`;

/** Three tries in ten seconds are allowed for each address, and every test comes from the same PC. */
export const anotherAddress = () => ({
  'x-forwarded-for': `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`,
});

/** Talks to the shop without a page, like the browser of somebody at another place. */
export const visitor = (request: APIRequest, baseURL = '', storageState?: string) =>
  request.newContext({ baseURL, storageState, extraHTTPHeaders: { origin: baseURL, ...anotherAddress() } });

/** An account that only the tests use, with a password that only this run knows. */
export async function account(name: string, role: Role) {
  const [email, password] = [`${name}@e2e.example.test`, randomUUID()];
  const { id } = await db.user.upsert({
    where: { email },
    create: { id: randomUUID(), email, name, role, emailVerified: true },
    update: { role, banned: false },
  });
  await db.account.deleteMany({ where: { userId: id } });
  const credential = { providerId: 'credential', accountId: id, password: await hashPassword(password) };
  await db.account.create({ data: { id: randomUUID(), userId: id, ...credential } });
  return { email, password };
}
