import { randomInt, randomUUID } from 'node:crypto';
import type { APIRequest, Page } from '@playwright/test';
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

/** The links to the pages of the admin. On a phone they stand in the menu, which this opens. */
export async function adminPages(page: Page) {
  const isPhone = (page.viewportSize()?.width ?? 0) < 901;
  if (isPhone) await page.locator('.menu-button').click();
  return page.getByRole(isPhone ? 'dialog' : 'navigation', { name: 'Pages of the admin' }).getByRole('link');
}

/** To a page of the admin like a person. */
export const goTo = async (page: Page, name: string) => (await adminPages(page)).filter({ hasText: name }).click();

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
