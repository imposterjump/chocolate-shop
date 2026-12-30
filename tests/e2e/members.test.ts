import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { db } from './database';
import { account, anotherAddress, stateOf } from './team';

// Who may enter the admin, from the invitation to the day when somebody is switched off

test.use({ storageState: stateOf('owner') });
const made: string[] = [];
test.afterEach(async () => {
  await db.user.deleteMany({ where: { email: { in: made.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

const team = (page: Page) =>
  page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Team', exact: true }) });
const person = (page: Page, name: string) => team(page).locator('details').filter({ hasText: name });
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const says = (page: Page, text: string) => expect(page.locator('.toast')).toContainText(text);

test('invited, a password chosen, at work, and out at the next step', async ({ page, browser }) => {
  const [name, email] = [`Mona ${randomUUID().slice(0, 8)}`, `${randomUUID()}@e2e.example.test`];
  made.push(email);
  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  await press(page, 'Invite someone');
  await expect(team(page).getByLabel('Name', { exact: true })).toBeFocused();
  await press(page, 'Send the invitation');
  await expect(team(page).getByLabel('Name', { exact: true })).toHaveAccessibleDescription('This is still missing.');
  await team(page).getByLabel('Name', { exact: true }).fill(name);
  await team(page).getByLabel('Email', { exact: true }).fill(email.toUpperCase());
  await press(page, 'Send the invitation');
  await says(page, 'The invitation is on its way.');
  await expect(person(page, name)).toContainText(email);
  await expect(person(page, name)).toContainText('Staff, no password chosen yet');

  // The link from the email, in a browser of her own
  const { id } = await db.user.findUniqueOrThrow({ where: { email } });
  const link = await db.verification.findFirstOrThrow({ where: { value: id } });
  const hers = await browser.newContext({ storageState: undefined, extraHTTPHeaders: anotherAddress() });
  const mona = await hers.newPage();
  await mona.goto(`/en/admin/reset?token=${link.identifier.replace('reset-password:', '')}`);
  await mona.getByLabel('Password').fill('a-password-of-this-run');
  await press(mona, 'Save the password');
  await mona.getByRole('link', { name: 'Sign in' }).click();
  await mona.getByLabel('Email').fill(email);
  await mona.getByLabel('Password').fill('a-password-of-this-run');
  await press(mona, 'Sign in');
  await mona.waitForURL('**/en/admin/orders');
  await expect(mona.getByRole('navigation', { name: 'Pages of the admin' }).getByRole('link')).toHaveText([
    /^Orders/,
    'Stock',
  ]);

  const fee = page.locator('[name="deliveryFeeFils"]');
  await fee.fill('47.25'); // not saved: what happens to the team does not touch it
  await person(page, name).locator('summary').click();
  await press(page, 'Switch off');
  await says(page, 'Saved');
  await expect(person(page, name)).toContainText('switched off');
  await expect(fee).toHaveValue('47.25');
  await expect(page.locator('.bar')).toContainText('1 unsaved change');
  await expect(person(page, name).getByRole('button', { name: 'Send a new password link' })).toHaveCount(0);
  await mona.getByRole('link', { name: 'Stock', exact: true }).click();
  await mona.waitForURL('**/en/admin/login');
  await hers.close();
});

test('while one answer is on its way, the other buttons work already', async ({ page }) => {
  const [mona, omar] = await Promise.all(
    ['mona', 'omar'].map((name) => account(`${name}-waits-${test.info().project.name}`, 'staff')),
  );
  if (!mona || !omar) throw new Error('nobody there');
  made.push(mona.email, omar.email);
  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  let answer = () => {};
  const held = new Promise<void>((done) => {
    answer = done;
  });
  await page.route('**/admin/settings', async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.continue();
  });
  for (const [who, button] of [
    [mona, 'Send a new password link'],
    [omar, 'Switch off'],
  ] as const) {
    await person(page, who.email).locator('summary').click();
    await person(page, who.email).getByRole('button', { name: button }).click();
    await expect(person(page, who.email).getByRole('button', { name: button })).toHaveAttribute('aria-busy');
  }
  answer();
  await expect(person(page, omar.email)).toContainText('switched off');
  await expect(person(page, mona.email).locator('[aria-busy]')).toHaveCount(0);
});

test('whoever changes the own account is asked first, and is out then', async ({ page }) => {
  const me = await account(`leaves-${test.info().project.name}`, 'owner');
  made.push(me.email);
  await page.context().clearCookies();
  const headers = { origin: new URL(process.env.APP_URL ?? 'http://localhost:3000').origin, ...anotherAddress() };
  expect((await page.request.post('/api/auth/sign-in/email', { data: me, headers })).ok()).toBe(true);
  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  const mine = person(page, me.email);
  await mine.locator('summary').click();
  await mine.getByRole('button', { name: 'Make staff' }).click();
  const question = page.getByRole('dialog', { name: 'Change your own account?' });
  await question.getByRole('button', { name: 'Keep it as it is' }).click();
  await expect(question).toHaveCount(0);
  await mine.getByRole('button', { name: 'Make staff' }).click();
  await question.getByRole('button', { name: 'Make staff' }).click();
  await page.waitForURL('**/en/admin/login');
  expect(await db.user.findUniqueOrThrow({ where: { email: me.email } })).toMatchObject({ role: 'staff' });
});
