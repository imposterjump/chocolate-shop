import { randomUUID } from 'node:crypto';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { db } from './database';
import { account, anotherAddress, stateOf } from './team';

// Who may enter the admin, from the invitation to the day when somebody is switched off

test.use({ storageState: stateOf('owner') });
const made: string[] = [];
test.afterEach(async () => {
  await db.user.deleteMany({ where: { email: { in: made.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

const team = (page: Page, name = 'Team') =>
  page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) });
/** The link in the newest email to this person. */
async function linkOf(email: string) {
  const { id: value } = await db.user.findUniqueOrThrow({ where: { email } });
  const { identifier } = await db.verification.findFirstOrThrow({ where: { value }, orderBy: { createdAt: 'desc' } });
  return `/api/auth/reset-password/${identifier.replace('reset-password:', '')}?callbackURL=/en/admin/reset`;
}
const person = (page: Page, name: string) => team(page).locator('details').filter({ hasText: name });
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const says = (page: Page, text: string) => expect(page.locator('.toast')).toContainText(text);
/** For a moment after its answer a button does nothing: a second quick tap would undo what the first one did. */
const rested = (page: Page) => page.waitForTimeout(1600);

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
  await says(page, 'The invitation is on its way. The link in it works for 24 hours.');
  await expect(person(page, name)).toContainText(email);
  await expect(person(page, name)).toContainText('Staff, no password chosen yet');

  // The link from the email, in a browser of her own
  const link = await linkOf(email);
  const hers = await browser.newContext({ storageState: undefined, extraHTTPHeaders: anotherAddress() });
  const mona = await hers.newPage();
  await mona.goto(link);
  await mona.getByLabel('Password').fill('a-password-of-this-run');
  await press(mona, 'Save the password');
  await expect(mona.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await mona.goto(link); // the email is opened once more, to sign in: nobody types a second password in vain
  await expect(mona.getByText('This link was used already')).toBeVisible();
  await expect(mona.getByLabel('Password')).toHaveCount(0);
  await expect(mona.getByRole('link', { name: 'Forgot password?' })).toBeVisible();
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
  await press(page, 'Take back the invitation'); // this page is older than her password
  await says(page, 'was already used or taken back.');
  await person(page, name).getByRole('button', { name: 'Switch off' }).dispatchEvent('click'); // under the same finger
  await rested(page);
  expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ banned: false });
  await press(page, 'Switch off');
  await expect(page.locator('.toast')).toHaveText(new RegExp(`^.?${name}.? is switched off\\.$`));
  await expect(person(page, name)).toContainText('switched off');
  await expect(fee).toHaveValue('47.25');
  await expect(page.locator('.bar')).toContainText('1 unsaved change');
  await expect(person(page, name).getByRole('button', { name: 'Send a new password link' })).toHaveCount(0);
  await mona.getByRole('link', { name: 'Stock', exact: true }).click();
  await mona.waitForURL('**/en/admin/login');
  await hers.close();
});

/** Not on the page: other tests add people to the same list meanwhile. */
const placeInRow = (button: Locator) =>
  button.evaluate((element) => {
    const [own, row] = [element, element.closest('details') ?? element].map((one) => one.getBoundingClientRect());
    return own && row && [own.x - row.x, own.y - row.y].map(Math.round);
  });

test('pressed twice: what was wanted stays, and the page says who is what now', async ({ page }) => {
  const layla = await account(`twice-${test.info().project.name}`, 'owner');
  made.push(layla.email);
  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  // One's own line stands last: it grows as soon as there is a second owner, and would move those below it
  await expect(team(page).locator('details').last()).toContainText('Owner, you');
  const hers = person(page, layla.email);
  await hers.locator('summary').click();
  for (const [button, next, now] of [
    ['Make staff', 'Make owner', { role: 'staff', banned: false }],
    ['Switch off', 'Switch on', { role: 'staff', banned: true }],
    ['Switch on', 'Switch off', { role: 'staff', banned: false }],
  ] as const) {
    const place = await placeInRow(hers.getByRole('button', { name: button }));
    await hers.getByRole('button', { name: button }).click();
    const there = hers.getByRole('button', { name: next });
    expect(await placeInRow(there)).toEqual(place); // under the same finger stands the opposite, and nothing else
    await there.dispatchEvent('click');
    await rested(page);
    expect(await db.user.findUniqueOrThrow({ where: { email: layla.email } })).toMatchObject(now);
  }
  await expect(hers).toContainText('Staff');
});

test('one after the other: whoever is pressed next is never passed over', async ({ page }) => {
  const three = await Promise.all([1, 2, 3].map((n) => account(`in-a-row-${n}-${test.info().project.name}`, 'staff')));
  made.push(...three.map(({ email }) => email));
  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  for (const { email } of three) await person(page, email).locator('summary').click();
  // Every line gets shorter with its answer, so the next button moves while it is pressed: no mouse
  for (const { email } of three) await person(page, email).getByRole('button', { name: 'Switch off' }).press('Enter');
  for (const { email } of three) await expect(person(page, email)).toContainText('switched off');
});

test('an invitation taken back: whoever moves up into its place is closed, and three more taps change nobody', async ({
  page,
}) => {
  const people = [1, 2, 3].map((n) => `moves-up-${n}-${test.info().project.name}@e2e.example.test`);
  const [first = '', ...others] = people;
  made.push(...people);
  for (const email of people) {
    await db.user.create({ data: { id: randomUUID(), email, name: email, role: 'staff', emailVerified: true } });
  }
  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  for (const email of people) await person(page, email).locator('summary').click();
  const button = person(page, first).getByRole('button', { name: 'Take back the invitation' });
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await button.boundingBox()) as DOMRect;
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(person(page, first)).toHaveCount(0);
  for (const email of others) await expect(person(page, email)).not.toHaveAttribute('open');
  for (let tap = 0; tap < 3; tap++) {
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForTimeout(400);
  }
  await says(page, 'no longer works.');
  expect(await db.user.count({ where: { email: { in: others }, role: 'staff', banned: false } })).toBe(2);
});

async function inviteInArabic(page: Page, name: string, email: string) {
  await page.goto('/ar/admin/settings', { waitUntil: 'networkidle' });
  await press(page, 'دعوة شخص');
  await expect(team(page, 'الفريق').getByText(/^ستصل الدعوة ب.+، مثل كل رسائل الفريق\.$/)).toBeVisible();
  await team(page, 'الفريق').getByLabel('الاسم', { exact: true }).fill(name);
  await team(page, 'الفريق').getByLabel('البريد الإلكتروني', { exact: true }).fill(email);
  await press(page, 'إرسال الدعوة');
}

test('whoever is in the team already stays what they are, and the page says so', async ({ page }) => {
  const { email } = await account(`is-there-${test.info().project.name}`, 'owner');
  made.push(email);
  await inviteInArabic(page, 'Somebody', email); // the form begins with "Staff"
  await says(page, 'ضمن الإدارة أصلًا، ولن يتغير ذلك.');
  expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ role: 'owner' });
});

test('invited with a slip in the address, taken back, and the link of the stranger leads nowhere', async ({ page }) => {
  const [name, email] = [`Mona ${randomUUID().slice(0, 8)}`, `${randomUUID()}@e2e.example.test`];
  made.push(email);
  await inviteInArabic(page, name, email);
  await says(page, 'الدعوة في الطريق.');

  const link = await linkOf(email);
  const hers = team(page, 'الفريق').locator('details').filter({ hasText: name });
  await hers.locator('summary').click();
  await expect(hers.getByRole('button', { name: 'إيقاف الحساب' })).toHaveCount(0);
  await hers.getByRole('button', { name: 'سحب الدعوة' }).click();
  await expect(hers).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'الفريق', exact: true })).toBeFocused();
  await page.goto(link);
  await expect(page).toHaveURL('/en/admin/reset');
  await expect(page.getByText('This link was used already')).toBeVisible();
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
  await expect(mine).toContainText('Owner, you');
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
