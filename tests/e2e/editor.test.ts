import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { chocolate, db } from './database';
import { stateOf } from './team';

test.use({ storageState: stateOf('owner') });

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const bar = (page: Page) => page.locator('.bar');
const save = (page: Page) => bar(page).getByRole('button', { name: /^Save/ }).click();
const says = (page: Page, text: string) => expect(page.locator('.toast')).toContainText(text);

const made: string[] = [];
/** The editor with a chocolate that nobody else has. */
async function open(page: Page) {
  const { id, nameEn } = await chocolate();
  made.push(id);
  await page.goto(`/en/admin/items/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nameEn);
  return { id, name: nameEn, now: () => db.product.findUniqueOrThrow({ where: { id } }) };
}
test.afterEach(async () => {
  await db.product.deleteMany({ where: { id: { in: made.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

test('a new chocolate: what is wrong stands beside its field, and saved it has its own page', async ({ page }) => {
  await page.goto('/en/admin/items/new');
  const name = `Test ${randomUUID().slice(0, 8)}`;
  await field(page, 'Name (English)').fill('Tset');
  await field(page, 'Web address').focus(); // only looked at: it still follows the name
  await field(page, 'Name (English)').fill(name);
  await expect(field(page, 'Web address')).toHaveValue(name.toLowerCase().replace(' ', '-'));
  await field(page, 'Web address').fill('test'); // written by hand it stays, also if the name was the same for a moment
  await field(page, 'Name (English)').fill('Test');
  await field(page, 'Name (English)').fill(name);
  await expect(field(page, 'Web address')).toHaveValue('test');
  await field(page, 'Web address').fill('');
  await field(page, 'Visible in the shop').check();
  await expect(field(page, 'Web address')).toHaveValue(name.toLowerCase().replace(' ', '-'));
  await field(page, 'Price').fill('155.10');
  await field(page, 'In stock').fill('a lot');
  await save(page);
  await expect(field(page, 'Price')).toBeFocused();
  await expect(field(page, 'Price')).toHaveAccessibleDescription(/^Write it like 155 or 155.25/);
  await expect(field(page, 'In stock')).toHaveAccessibleDescription('A whole number from 0 to 9,999.');
  await expect(field(page, 'Visible in the shop')).toHaveAccessibleDescription(
    'To show it in the shop, it still needs: Name (Arabic), One sentence (English), One sentence (Arabic).',
  );

  await field(page, 'Price').fill('١٥٥٫٥'); // with Arabic digits
  await field(page, 'In stock').fill('12');
  await save(page);
  await expect(field(page, 'Visible in the shop')).toBeFocused(); // still not complete
  await field(page, 'Name (Arabic)').fill('تجربة');
  await field(page, 'One sentence (English)').fill('For a test.');
  await field(page, 'One sentence (Arabic)').fill('للتجربة.');
  await expect(field(page, 'Visible in the shop')).toHaveAccessibleDescription(
    'No photo yet. The shop shows only its background.',
  );
  await field(page, 'Visible in the shop').uncheck();
  await page.route('**/admin/items/new', async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  await save(page);
  await expect(page.locator('.sheet[inert]')).toHaveCount(1); // typed now, it would be lost with this page
  await expect(page).toHaveURL(/\/admin\/items\/c\w+$/);
  made.push(page.url().split('/').at(-1) as string);
  await says(page, 'Saved');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(field(page, 'Price')).toHaveValue('155.50');
  await expect(bar(page)).toHaveCount(0);
});

test('pressed twice it is saved once, and what one types meanwhile stays', async ({ page }) => {
  const { now } = await open(page);
  const sent: string[] = [];
  await page.route('**/admin/items/*', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    sent.push(route.request().url());
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await field(page, 'Price').fill('160');
  await save(page);
  await field(page, 'Old price').fill('180');
  await field(page, 'Old price').press('Enter');
  await field(page, 'Price').fill('155'); // the old one again, but 160 is on its way
  await save(page);
  await says(page, 'Saved');
  expect(sent).toHaveLength(1);
  expect(await now()).toMatchObject({ priceFils: 16000, compareAtFils: null });
  await expect(bar(page)).toContainText('2 unsaved changes');
  await expect(field(page, 'Old price')).toHaveValue('180');
  await expect(field(page, 'Price')).toHaveValue('155');

  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(field(page, 'Old price')).toHaveValue('');
  await expect(field(page, 'Price')).toHaveValue('160');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('somebody else has saved it meanwhile: one is told and decides, and only the own changes are written', async ({
  page,
}) => {
  const { id, now } = await open(page);
  await field(page, 'In stock').fill('30');
  await db.product.update({ where: { id }, data: { priceFils: 17000, stock: 12 } });
  await save(page);
  await expect(bar(page)).toContainText(/This was saved at .+ [ap]m, while you had it open/);
  await expect(field(page, 'Price')).toHaveValue('170'); // what the other one saved
  await expect(field(page, 'In stock')).toHaveAccessibleDescription('The shop has 12 now.');
  expect(await now()).toMatchObject({ stock: 12 });

  await bar(page).getByRole('button', { name: 'Save anyway' }).click();
  await says(page, 'Saved');
  expect(await now()).toMatchObject({ priceFils: 17000, stock: 30 });
});

test('a change that was taken back does not come to life when somebody else has saved', async ({ page }) => {
  const { id, now } = await open(page);
  await field(page, 'In stock').fill('30');
  await field(page, 'In stock').fill('14'); // as before
  await field(page, 'Web address').focus();
  await field(page, 'Price').fill('160');
  await db.product.update({ where: { id }, data: { slug: `${id}-new`, stock: 12 } });
  await save(page);
  await expect(bar(page)).toContainText('while you had it open');
  await expect(bar(page)).toContainText('1 unsaved change');
  await bar(page).getByRole('button', { name: 'Save anyway' }).click();
  await says(page, 'Saved');
  expect(await now()).toMatchObject({ priceFils: 16000, stock: 12, slug: `${id}-new` });
});

test('what was sold while one typed a number stays sold', async ({ page }) => {
  const { id, now } = await open(page);
  await field(page, 'In stock').fill('30');
  await db.$executeRaw`UPDATE "Product" SET stock = stock - 2 WHERE id = ${id}`; // as an order does it
  await save(page);
  await says(page, '2 were sold meanwhile. Now 28.');
  await expect(field(page, 'In stock')).toHaveValue('28');
  expect(await now()).toMatchObject({ stock: 28 });
});

test('signed out or without a connection: nothing that was typed is lost', async ({ page, context }) => {
  await open(page);
  const cookies = await context.cookies();
  await field(page, 'One sentence (English)').fill('Typed before.');

  await context.setOffline(true);
  await save(page);
  await expect(bar(page)).toContainText('Please try again.');
  await context.setOffline(false);
  await context.clearCookies();
  await save(page);
  await expect(bar(page)).toContainText('You are signed out');
  await expect(bar(page).getByRole('link', { name: 'Sign in' })).toHaveAttribute('target', '_blank');
  await expect(field(page, 'One sentence (English)')).toHaveValue('Typed before.');

  await context.addCookies(cookies); // signed in again in the other tab
  await save(page);
  await says(page, 'Saved');
  await expect(bar(page)).toHaveCount(0);
});

test('removing asks first, leads to the list, and can be undone there', async ({ page }) => {
  const { name, now } = await open(page);
  const row = page.getByRole('row').filter({ hasText: name });
  const ask = page.getByRole('button', { name: 'Remove this chocolate' });
  const dialog = page.getByRole('dialog', { name: `Remove ${name} from the shop?` });
  await ask.click();
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toHaveCount(0);
  expect((await now()).archivedAt).toBeNull();

  await ask.click();
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(page).toHaveURL('/en/admin/items');
  await says(page, `${name} was removed.`);
  await expect(row).toHaveCount(0);
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect(row).toHaveCount(1);
  expect((await now()).archivedAt).toBeNull();
});
