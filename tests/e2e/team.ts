import { randomInt, randomUUID } from 'node:crypto';
import type { APIRequest, APIRequestContext } from '@playwright/test';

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
export async function account(owner: APIRequestContext, name: string, role: Role) {
  const person = { email: `${name}@e2e.example.test`, password: randomUUID() };
  const made = await owner.post('/api/auth/admin/create-user', {
    data: { ...person, name, role, data: { emailVerified: true } },
  });
  if (!made.ok()) {
    const query = new URLSearchParams({ searchField: 'email', searchValue: person.email });
    const { users } = await (await owner.get(`/api/auth/admin/list-users?${query}`)).json();
    const data = { userId: users[0].id, newPassword: person.password };
    await owner.post('/api/auth/admin/set-user-password', { data });
  }
  return person;
}
