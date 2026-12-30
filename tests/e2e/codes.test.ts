import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { db } from './database';
import { goSilent, waitInVain } from './silence';
import { stateOf } from './team';

test.use({ storageState: stateOf('owner') });

const made: string[] = [];
const newName = () => {
  const code = `T${randomUUID().slice(0, 8).toUpperCase()}`;
  made.push(code);
  return code;
};
test.afterEach(async () => {
  await db.discountCode.deleteMany({ where: { code: { in: made.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const save = (page: Page) => page.locator('.bar').getByRole('button', { name: 'Save' }).click();
const says = (page: Page, text: string) => expect(page.locator('.toast')).toContainText(text);
const sentence = (page: Page) => page.locator('form').getByRole('status').first();
const arrow = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Back', exact: true });

test('a new code: the sentence on top says what it does, and it stands in the list', async ({ page }) => {
  const code = newName();
  await page.goto('/en/admin/codes', { waitUntil: 'networkidle' });
  await page.getByRole('main').getByRole('link', { name: 'Add a code' }).click();
  await field(page, 'Percent off').fill('15');
  await expect(sentence(page)).toHaveText('15% off, once per client, no end');
  await save(page);
  await expect(field(page, 'Code')).toBeFocused();
  await expect(field(page, 'Code')).toHaveAccessibleDescription(/Use 3 to 20 letters and digits/);
  await field(page, 'Code').fill(` ${code.toLowerCase()}`);
  await field(page, 'At most (optional)').fill('60');
  const last = field(page, 'Ends on (optional)');
  await last.fill('2026-01-01');
  await save(page);
  await expect(last).toHaveAccessibleDescription('This day is over. Choose today or a later one.');
  await field(page, 'Starts on (optional)').fill('2099-03-10');
  await last.fill('2099-03-09');
  await expect(last).toHaveAccessibleDescription('It cannot end before it starts.');
  await last.fill('2099-03-12');
  await expect(sentence(page)).toHaveText(/^15% off, at most AED 60, once per client, from 10 March.*, until 12 March/);
  await save(page);
  await says(page, 'Saved');
  const { id } = await db.discountCode.findUniqueOrThrow({ where: { code } });
  await expect(page).toHaveURL(`/en/admin/codes/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(code);
  await expect(page.locator('.bar')).toBeEmpty();

  await field(page, 'Switched on').uncheck();
  await save(page);
  await says(page, 'Saved');
  await expect(page.locator('.bar')).toBeEmpty();
  await arrow(page).click(); // to the list, not to the empty form of a new one
  await expect(page).toHaveURL('/en/admin/codes');
  const row = page.getByRole('row').filter({ hasText: code });
  await expect(row).toContainText('15% off, at most AED 60, once per client');
  await expect(row).toContainText('Off');
});

test('a new code without anything in it: "Save" leads to what is missing, and nobody is asked who leaves', async ({
  page,
}) => {
  await page.goto('/en/admin/codes', { waitUntil: 'networkidle' });
  await page.getByRole('main').getByRole('link', { name: 'Add a code' }).click();
  await expect(page.locator('.bar').getByRole('button')).toHaveText(['Save']); // there is nothing to discard
  await expect(page.locator('.bar')).toBeInViewport({ ratio: 1 });
  await save(page);
  await expect(field(page, 'Code')).toBeFocused();
  await expect(field(page, 'Code')).toHaveAccessibleDescription(/Use 3 to 20 letters and digits/);
  await expect(field(page, 'Percent off')).toHaveAttribute('aria-invalid', 'true');
  await arrow(page).click();
  await expect(page).toHaveURL('/en/admin/codes');
  await expect(page.getByRole('main').getByRole('link', { name: 'Add a code' })).toBeVisible();
});

test('the page of a code names who has it', async ({ page }) => {
  const [code, name] = [newName(), `Holder ${randomUUID().slice(0, 8)}`];
  const { id } = await db.discountCode.create({ data: { code, type: 'PERCENT', value: 5 } });
  await page.goto(`/en/admin/codes/${id}`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Who has it' })).toHaveCount(0); // nobody
  const client = await db.customer.create({
    data: { name, email: `${id}@e2e.example.test`, codes: { create: { discountCodeId: id } } },
  });
  try {
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Who has it' })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name }).click();
    await expect(page).toHaveURL(`/en/admin/clients/${client.id}`);
    await expect(page.locator('main')).toContainText(code);
  } finally {
    await db.customer.delete({ where: { id: client.id } });
  }
});

test('a name that is there already, and an amount instead of a percentage', async ({ page }) => {
  const code = newName();
  await db.discountCode.create({ data: { code, type: 'PERCENT', value: 5 } });
  await page.goto('/en/admin/codes/new', { waitUntil: 'networkidle' });
  await field(page, 'Code').fill(code);
  await page.getByText('Amount', { exact: true }).click();
  await expect(field(page, 'At most (optional)')).toHaveCount(0);
  await field(page, 'Amount off (AED)').fill('25');
  await expect(sentence(page)).toHaveText('AED 25 off, once per client, no end');
  await save(page);
  await expect(field(page, 'Code')).toHaveAccessibleDescription(/This code exists already\./);
  await field(page, 'Code').fill(newName());
  await expect(field(page, 'Code')).not.toHaveAccessibleDescription(/exists/);
  await save(page);
  await says(page, 'Saved');
});

test('one that is over says so, and can still be changed', async ({ page }) => {
  const code = newName();
  await db.discountCode.create({ data: { code, type: 'PERCENT', value: 5, endsAt: new Date('2026-01-01T20:00:00Z') } });
  await page.goto('/en/admin/codes', { waitUntil: 'networkidle' });
  const row = page.getByRole('row').filter({ hasText: code });
  await expect(row).toContainText('Ended');
  await row.getByRole('link').click();
  await field(page, 'Percent off').fill('6');
  await field(page, 'Percent off').press('Enter'); // the next field, nothing is sent
  await expect(field(page, 'At most (optional)')).toBeFocused();
  await save(page);
  await says(page, 'Saved');
});

test('no answer: everything stays, the same once more is no second code, and Back keeps it', async ({ page }) => {
  const code = newName();
  await page.clock.install();
  await page.goto('/en/admin/codes', { waitUntil: 'networkidle' });
  await page.getByRole('main').getByRole('link', { name: 'Add a code' }).click();
  await field(page, 'Code').fill(code);
  await field(page, 'Percent off').fill('10');
  await page.route('**/admin/codes/**', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch(); // it arrives, and nobody hears of it
  });
  await save(page);
  await expect.poll(() => db.discountCode.count({ where: { code } })).toBe(1);
  await page.clock.fastForward(16_000);
  await expect(page.locator('.bar').getByRole('alert')).toContainText('nothing is saved twice');
  await expect(field(page, 'Code')).toHaveValue(code);
  await page.unroute('**/admin/codes/**');
  await page.reload({ waitUntil: 'networkidle' }); // the silent request would hold back everything else
  await expect(field(page, 'Code')).toHaveValue(code);
  await expect(page.locator('.sheet')).toHaveAttribute('inert'); // nobody knows yet whether the shop has it
  await save(page);
  await says(page, 'Saved');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(code);
  expect(await db.discountCode.count({ where: { code } })).toBe(1);
});

test('a tab that is duplicated with a new code in it makes a code of its own', async ({ page, context }) => {
  const [one, two] = [newName(), newName()];
  await page.goto('/en/admin/codes/new', { waitUntil: 'networkidle' });
  await field(page, 'Code').fill(one);
  await field(page, 'Percent off').fill('10');
  const draft = await page.evaluate(() => JSON.stringify(sessionStorage));
  const other = await context.newPage();
  await other.addInitScript((kept) => Object.assign(sessionStorage, JSON.parse(kept)), draft);
  await other.goto('/en/admin/codes/new', { waitUntil: 'networkidle' });
  await expect(field(other, 'Code')).toHaveValue(one);
  await field(other, 'Code').fill(two);
  for (const tab of [page, other]) {
    await save(tab);
    await says(tab, 'Saved');
  }
  expect(await db.discountCode.count({ where: { code: { in: [one, two] } } })).toBe(2);
});

/** What is sent now arrives, and nobody hears of it. */
async function loseAnswer(page: Page, isThere: () => Promise<unknown>) {
  await page.route('**/admin/codes/**', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    await route.abort();
  });
  await save(page);
  await expect(page.locator('.bar').getByRole('alert')).toContainText('No clear answer came.');
  await page.unroute('**/admin/codes/**');
  expect(await isThere()).toBeTruthy();
}
const discard = (page: Page) => page.locator('.bar').getByRole('button', { name: 'Discard' }).click();

test('no answer, then Discard: the page shows what the shop has', async ({ page }) => {
  const code = newName();
  const { id } = await db.discountCode.create({ data: { code, type: 'PERCENT', value: 10 } });
  await page.goto(`/en/admin/codes/${id}`, { waitUntil: 'networkidle' });
  await field(page, 'Percent off').fill('50');
  await loseAnswer(page, () => db.discountCode.findFirst({ where: { code, value: 50 } }));
  await expect(page.locator('.sheet')).toHaveAttribute('inert');
  await discard(page);
  await expect(page.locator('.bar')).toBeEmpty();
  await expect(field(page, 'Percent off')).toHaveValue('50');
  await field(page, 'Percent off').fill('20'); // and it can be changed again
  await save(page);
  await says(page, 'Saved');
});

test('no answer for a new code, then Discard: the list says whether it is there', async ({ page }) => {
  const code = newName();
  await page.goto('/en/admin/codes/new', { waitUntil: 'networkidle' });
  await field(page, 'Code').fill(code);
  await field(page, 'Percent off').fill('10');
  await loseAnswer(page, () => db.discountCode.findFirst({ where: { code } }));
  await discard(page);
  await expect(page).toHaveURL('/en/admin/codes');
  await expect(page.getByRole('row').filter({ hasText: code })).toContainText('10% off');
  await page.goto('/en/admin/codes/new', { waitUntil: 'networkidle' });
  await expect(field(page, 'Code')).toHaveValue('');
});

test('the save hangs: the page says so, and Discard does not wait for it', async ({ page }) => {
  const code = newName();
  const { id } = await db.discountCode.create({ data: { code, type: 'PERCENT', value: 10 } });
  await goSilent(page);
  await page.goto(`/en/admin/codes/${id}`, { waitUntil: 'networkidle' });
  await field(page, 'Percent off').fill('50');
  await save(page);
  await waitInVain(page, () => db.discountCode.findFirst({ where: { code, value: 50 } }));
  await discard(page);
  await expect(page.locator('.bar')).toBeEmpty();
  await expect(field(page, 'Percent off')).toHaveValue('50');
  await field(page, 'Percent off').fill('20');
  await save(page);
  await says(page, 'Saved');
});

test('Discard on a slow connection, and then Back: nobody is brought back to the form', async ({ page }) => {
  const code = newName();
  const { id } = await db.discountCode.create({ data: { code, type: 'PERCENT', value: 10 } });
  await page.goto('/en/admin/codes', { waitUntil: 'networkidle' });
  await page.getByRole('row').filter({ hasText: code }).getByRole('link').click();
  await field(page, 'Percent off').fill('50');
  await loseAnswer(page, () => db.discountCode.findFirst({ where: { code, value: 50 } }));
  let letGo = () => {};
  const isSlow = new Promise<void>((done) => {
    letGo = done;
  });
  await page.route('/api/health', async (route) => {
    await isSlow;
    await route.continue();
  });
  await discard(page);
  await page.goBack();
  const row = page.getByRole('row').filter({ hasText: code });
  await expect(row).toBeVisible(); // at once, it does not wait for the connection
  const isAsked = page.waitForResponse('/api/health');
  letGo();
  await isAsked;
  await page.waitForTimeout(500);
  await expect(page).toHaveURL('/en/admin/codes');
  await expect(row).toBeVisible();
  await page.goto(`/en/admin/codes/${id}`, { waitUntil: 'networkidle' });
  await expect(page.locator('.bar')).toBeEmpty(); // and it was thrown away all the same
});
