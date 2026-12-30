import { randomUUID } from 'node:crypto';
import { expect, type Page, type Route, test } from '@playwright/test';
import { chocolate, db } from './database';
import { goSilent, waitInVain } from './silence';
import { watch, weakSignal } from './slow';
import { goTo, stateOf } from './team';

test.use({ storageState: stateOf('owner') });

/** The shop saves, but its answer never arrives. */
const loseAnswer = (route: Route) =>
  route.request().method() === 'POST' ? route.fetch().then(() => route.abort()) : route.continue();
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
  await expect(page.getByText('sold so far')).toHaveCount(0);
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
  await expect(field(page, 'Name (Arabic)')).toBeFocused(); // the first of them all
  await expect(field(page, 'Name (Arabic)')).toHaveAccessibleDescription('The shop needs this.');
  await expect(field(page, 'Price')).toHaveAccessibleDescription(/^Write it like 155 or 155.25/);
  await expect(field(page, 'In stock')).toHaveAccessibleDescription('A whole number from 0 to 9,999.');
  await expect(field(page, 'Visible in the shop')).toHaveAccessibleDescription(
    'To show it in the shop, it still needs: Name (Arabic), One sentence (English), One sentence (Arabic).',
  );

  await field(page, 'Price').fill('١٥٥٫٥'); // with Arabic digits
  await field(page, 'In stock').fill('12');
  await save(page);
  await expect(field(page, 'Name (Arabic)')).toBeFocused(); // still not complete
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
  await expect(page).toHaveURL(/\/admin\/items\/[\d-]+$/);
  made.push(page.url().split('/').at(-1) as string);
  await says(page, 'Saved');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(field(page, 'Price')).toHaveValue('155.50');
  await expect(bar(page)).toBeEmpty();
});

test('the price stands right below the photos, and only for a new chocolate the names come first', async ({ page }) => {
  await open(page);
  const parts = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(parts).toHaveText([
    'Photos',
    'Price and stock',
    'Moving background',
    'Name and sentence',
    'In the shop',
  ]);
  await page.goto('/en/admin/items/new');
  await expect(parts).toHaveText([
    'Photos',
    'Moving background',
    'Name and sentence',
    'Price and stock',
    'In the shop',
  ]);
});

test('a new chocolate without anything in it is not saved: "Save" leads to its name', async ({ page }) => {
  await page.goto('/en/admin/items/new', { waitUntil: 'networkidle' });
  await expect(bar(page).getByRole('button')).toHaveText(['Save']);
  await expect(bar(page)).toBeInViewport({ ratio: 1 });
  await save(page);
  await expect(field(page, 'Name (English)')).toBeFocused();
  await expect(field(page, 'Name (English)')).toHaveAccessibleDescription('The shop needs this.');
  expect(await db.product.count({ where: { nameEn: '' } })).toBe(0);
});

test('a new chocolate, and its answer is lost: saved again it is opened, not there twice', async ({
  page,
  context,
}) => {
  const name = `Lost ${Date.now()}`;
  const all = () => db.product.findMany({ where: { nameEn: { startsWith: name } } });
  await page.goto('/en/admin/items/new');
  await field(page, 'Name (English)').fill(name);
  await field(page, 'In stock').fill('9');
  await page.route('**/admin/items/new', loseAnswer);
  await save(page);
  await expect(bar(page)).toContainText('nothing is saved twice');
  await expect(page.locator('.sheet[inert]')).toHaveCount(1);
  const [there] = await all();
  made.push(there?.id as string);
  await page.unroute('**/admin/items/new', loseAnswer);

  const cookies = await context.cookies();
  await context.clearCookies(); // signed out in between: it is still not clear, so nothing can be changed
  await save(page);
  await expect(bar(page)).toContainText('You are signed out');
  await expect(page.locator('.sheet[inert]')).toHaveCount(1);
  await context.addCookies(cookies);

  await page.goto('/en/admin/items'); // also after "Back"
  await expect(page.locator('.toast')).toHaveCount(0); // nobody knows whether it was saved
  await page.goto('/en/admin/items/new');
  await expect(field(page, 'Name (English)')).toHaveValue(name);
  await expect(page.locator('.sheet[inert]')).toHaveCount(1);
  await save(page);
  await expect(page).toHaveURL(`/en/admin/items/${there?.id}`);
  await expect(field(page, 'In stock')).toHaveValue('9');
  expect(await all()).toHaveLength(1);

  await page.goto('/en/admin/items');
  await page.getByRole('link', { name: 'Add a chocolate' }).click(); // and the next one is another one
  await field(page, 'Name (English)').fill(`${name} B`);
  await save(page);
  await says(page, 'Saved');
  const both = await all();
  made.push(...both.map(({ id }) => id));
  expect(both).toHaveLength(2);
});

test('a new chocolate, its answer is lost, and then "Discard": the next one is another one', async ({ page }) => {
  const name = `Gone ${Date.now()}`;
  const all = () => db.product.findMany({ where: { nameEn: { startsWith: name } } });
  await page.goto('/en/admin/items/new');
  await field(page, 'Name (English)').fill(name);
  await page.route('**/admin/items/new', loseAnswer);
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came');
  await page.unroute('**/admin/items/new', loseAnswer);
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(bar(page)).toHaveText('Save');
  await expect(page.locator('.toast')).toHaveCount(0); // no "Undo": it is in the shop, and would be there twice
  await field(page, 'Name (English)').fill(`${name} B`);
  await save(page);
  await says(page, 'Saved');
  const both = await all();
  made.push(...both.map(({ id }) => id));
  expect(both.map(({ nameEn }) => nameEn).sort()).toEqual([name, `${name} B`]);
});

test('no answer, but it was saved: "Save" says so, and "Discard" shows what the shop has', async ({ page }) => {
  const { now } = await open(page);
  const lost = async (price: string) => {
    await field(page, 'Price').fill(price);
    await page.route('**/admin/items/*', loseAnswer);
    await save(page);
    await expect(bar(page)).toContainText('No clear answer came');
    await page.unroute('**/admin/items/*', loseAnswer);
  };
  await lost('171');
  await save(page);
  await says(page, 'Saved');
  await expect(bar(page)).toBeEmpty();
  await field(page, 'Price').fill('172');
  await expect(bar(page).getByRole('alert')).toHaveCount(0); // what one was told before is over
  await field(page, 'Price').fill('171');

  await lost('173');
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(bar(page)).toBeEmpty();
  await expect(field(page, 'Price')).toHaveValue('173');
  expect(await now()).toMatchObject({ priceFils: 17300 });
});

test('the save hangs: the page says so, and "Discard" does not wait for it', async ({ page }) => {
  await goSilent(page);
  const { now } = await open(page);
  await field(page, 'Price').fill('171');
  await save(page);
  await waitInVain(page, async () => (await now()).priceFils === 17_100);
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(bar(page)).toBeEmpty();
  await expect(field(page, 'Price')).toHaveValue('171');
  await field(page, 'Price').fill('172');
  await save(page);
  await says(page, 'Saved');
  expect((await now()).priceFils).toBe(17_200);
});

test('no answer, it was saved, and two were sold before the next try: they stay sold', async ({ page }) => {
  const { id, now } = await open(page);
  await field(page, 'In stock').fill('30');
  await page.route('**/admin/items/*', loseAnswer);
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came');
  await page.unroute('**/admin/items/*', loseAnswer);
  await db.$executeRaw`UPDATE "Product" SET stock = stock - 2 WHERE id = ${id}`;
  await save(page);
  await says(page, 'Changed meanwhile. Now 28.');
  await expect(field(page, 'In stock')).toHaveValue('28');
  await expect(bar(page)).toBeEmpty();
  expect(await now()).toMatchObject({ stock: 28 });
});

test('"Back" and "Forward" while it is being saved: it counts once', async ({ page }) => {
  const { name, now } = await open(page);
  await page.goto('/en/admin/items');
  await page.getByRole('link', { name }).click();
  await field(page, 'In stock').fill('30');
  let answer: (() => void) | undefined;
  await page.route('**/admin/items/*', async (route) => {
    if (route.request().method() !== 'POST' || answer) return route.continue(); // only the first one waits
    const arrived = new Promise<void>((done) => {
      answer = done;
    });
    const response = await route.fetch();
    await arrived;
    await route.fulfill({ response });
  });
  await save(page);
  await expect.poll(async () => (await now()).stock).toBe(30); // saved, but nobody here knows it yet
  await page.goBack();
  await expect(page).toHaveURL('/en/admin/items');
  await page.goForward();
  await expect(field(page, 'In stock')).toHaveValue('30');
  await expect(bar(page)).toContainText('No clear answer came'); // this page is a new one and knows nothing yet
  answer?.();
  await expect(bar(page)).toBeEmpty();
  await expect(field(page, 'In stock')).toHaveValue('30');
  expect(await now()).toMatchObject({ stock: 30 });
});

test('refused after "Back": one is told, and the next try does not replace what somebody else has saved', async ({
  page,
}) => {
  const { id, name, now } = await open(page);
  await page.goto('/en/admin/items');
  await page.getByRole('link', { name }).click();
  await field(page, 'Price').fill('171');
  await field(page, 'In stock').fill('30');
  await db.product.update({ where: { id }, data: { priceFils: 17000, stock: 12 } }); // a colleague was faster
  let letGo = () => {};
  const isOver = new Promise<void>((done) => {
    letGo = done;
  });
  await page.route('**/admin/items/*', async (route) => {
    if (route.request().method() === 'POST') await isOver;
    await route.continue();
  });
  await save(page);
  await page.goBack();
  await expect(page).toHaveURL('/en/admin/items');
  letGo();
  await says(page, `Open “${name}” again, it may not be saved.`);

  await page.goForward();
  await expect(field(page, 'Price')).toHaveValue('171');
  await expect(bar(page)).toContainText('No clear answer came');
  await page.waitForTimeout(700); // the page is read again and has the version of the colleague now
  await save(page);
  await expect(bar(page).getByRole('button', { name: 'Save anyway' })).toBeVisible();
  expect(await now()).toMatchObject({ priceFils: 17000, stock: 12 });
});

test('whoever goes back while a new chocolate is being saved stays where they are', async ({ page }) => {
  const name = `Later ${Date.now()}`;
  await page.goto('/en/admin/items');
  await page.getByRole('link', { name: 'Add a chocolate' }).click();
  await field(page, 'Name (English)').fill(name);
  await page.route('**/admin/items/new', async (route) => {
    if (route.request().method() === 'POST') await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await save(page);
  await page.goBack();
  await says(page, 'Saved');
  await page.waitForTimeout(500);
  await expect(page).toHaveURL('/en/admin/items');
  const { id } = await db.product.findFirstOrThrow({ where: { nameEn: name } });
  made.push(id);
  await expect(page.getByRole('link', { name })).toHaveCount(1);
  await page.getByRole('link', { name: 'Add a chocolate' }).click();
  await expect(field(page, 'Name (English)')).toHaveValue(''); // nothing waits any more
});

test('pressed twice it is saved once, and until the answer is there nothing can be changed', async ({ page }) => {
  const { now } = await open(page);
  const sent: string[] = [];
  await page.route('**/admin/items/*', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    sent.push(route.request().url());
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await field(page, 'Price').fill('160');
  await field(page, 'Price').press('Enter'); // the next field, nothing is sent
  await expect(field(page, 'Old price')).toBeFocused();
  await bar(page).getByRole('button', { name: 'Save' }).dblclick();
  await expect(page.locator('.sheet[inert]')).toHaveCount(1);
  await says(page, 'Saved');
  await expect(page.locator('.sheet[inert]')).toHaveCount(0);
  expect(sent).toHaveLength(1);
  expect(await now()).toMatchObject({ priceFils: 16000, compareAtFils: null });
  await expect(bar(page)).toBeEmpty();

  await field(page, 'Old price').fill('180');
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(field(page, 'Old price')).toHaveValue('');
  await expect(field(page, 'Price')).toHaveValue('160');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await says(page, 'Changes discarded.'); // a slip of the thumb costs nothing
  await field(page, 'Price').fill('170');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect(field(page, 'Old price')).not.toHaveValue('');
  await expect(field(page, 'Price')).toHaveValue('170'); // what was typed after it stays
});

test('"Back" asks nothing and loses nothing, "Leave" and "Save" forget', async ({ page }) => {
  const { name, now } = await open(page);
  await page.goto('/en/admin/items');
  await page.getByRole('link', { name }).click();
  await field(page, 'Price').fill('171');
  await page.goBack();
  await expect(page).toHaveURL('/en/admin/items');
  await says(page, `“${name}” is not saved yet. Your changes wait there.`);
  await page.goForward();
  await says(page, 'What you had not saved is back.');
  await expect(field(page, 'Price')).toHaveValue('171');
  await expect(bar(page)).toContainText('1 unsaved change');
  page.once('dialog', (dialog) => dialog.accept()); // the question of the browser
  await page.reload();
  await says(page, 'What you had not saved is back.');
  await expect(field(page, 'Price')).toHaveValue('171');

  await goTo(page, 'Stock');
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL('/en/admin/stock');
  await expect(page.locator('.toast')).toHaveCount(0); // was asked, and answered
  await page.goBack();
  await expect(field(page, 'Price')).not.toHaveValue('171');
  await expect(bar(page)).toBeEmpty();

  await field(page, 'Price').fill('172');
  await save(page);
  await expect(bar(page)).toBeEmpty();
  await page.reload();
  await expect(field(page, 'Price')).toHaveValue('172');
  await expect(bar(page)).toBeEmpty();
  expect((await now()).priceFils).toBe(17200);
});

test('what waits is out of date when somebody else has saved meanwhile', async ({ page }) => {
  const { id } = await open(page);
  await field(page, 'Price').fill('171');
  await db.product.update({ where: { id }, data: { nameEn: 'Saved elsewhere' } });
  page.on('dialog', (dialog) => dialog.accept()); // the question of the browser
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saved elsewhere');
  await expect(field(page, 'Price')).not.toHaveValue('171');
  await expect(bar(page)).toBeEmpty();
});

test('a place that is taken: the page says where the other box goes', async ({ page }) => {
  await open(page);
  const places = page.getByRole('group', { name: 'Place on the landing page' });
  const first = places.getByRole('radio', { name: /^Place 1/ });
  const other = (await first.locator('xpath=ancestor::label').innerText()).replace(/^Place 1\s*/, '').trim();
  await first.check({ force: true });
  await expect(places.getByRole('status')).toHaveText(`${other} leaves the landing page.`);
  const rose = await db.product.findFirstOrThrow({ where: { stagePosition: 2 } });
  await page.goto(`/en/admin/items/${rose.id}`);
  await first.check({ force: true });
  await expect(places.getByRole('status')).toHaveText(`${other} moves to place 2.`);
  await places.getByRole('radio', { name: 'Not there' }).check({ force: true });
  await expect(places.getByRole('status')).toBeEmpty();
});

test('somebody else has saved it meanwhile: one is told and decides, and only the own changes are written', async ({
  page,
}) => {
  const { id, now } = await open(page);
  await field(page, 'In stock').fill('30');
  await db.product.update({ where: { id }, data: { priceFils: 17000, stock: 12 } });
  await save(page);
  await expect(bar(page)).toContainText(/This was saved at .+\s[ap]m, while you had it open/);
  await expect(field(page, 'Price')).toHaveValue('170'); // what the other one saved
  await expect(field(page, 'In stock')).toHaveAccessibleDescription('The shop has 12 now.');
  expect(await now()).toMatchObject({ stock: 12 });

  await bar(page).getByRole('button', { name: 'Save anyway' }).click();
  await says(page, 'Saved');
  expect(await now()).toMatchObject({ priceFils: 17000, stock: 30 });
});

test('once told, the number typed replaces the one of the shop, whatever comes in between', async ({ page }) => {
  const { id, now } = await open(page);
  const told = async (typed: number, stock: number) => {
    await field(page, 'In stock').fill(String(typed));
    await db.product.update({ where: { id }, data: { stock } });
    await save(page);
    await expect(field(page, 'In stock')).toHaveAccessibleDescription(`The shop has ${stock} now.`);
  };
  await told(30, 29); // a delivery that somebody else has counted
  await page.route('**/admin/items/*', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );
  await bar(page).getByRole('button', { name: 'Save anyway' }).click();
  await expect(bar(page)).toContainText('No clear answer came');
  await page.unroute('**/admin/items/*');
  await save(page);
  await says(page, 'Saved');
  expect(await now()).toMatchObject({ stock: 30 });

  await told(31, 28);
  await page.goto('/en/admin/items');
  await page.goto(`/en/admin/items/${id}`);
  await expect(field(page, 'In stock')).toHaveValue('31');
  await save(page);
  await says(page, 'Saved');
  expect(await now()).toMatchObject({ stock: 31 });

  await told(33, 26);
  await field(page, 'In stock').fill('26'); // taken back, so what one was told is over
  await expect(bar(page)).toBeEmpty();
  await field(page, 'Price').fill('172');
  await expect(bar(page).getByRole('alert')).toHaveCount(0);
  await field(page, 'Price').fill('155');
  await told(32, 27);
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(field(page, 'In stock')).toHaveValue('27');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await save(page);
  await says(page, 'Saved');
  expect(await now()).toMatchObject({ stock: 32 });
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
  await expect(field(page, 'In stock')).toHaveValue('12'); // what the shop has now comes a moment after its answer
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

  // The same with "Back" in between: the page opens with the number of now, not with the one that was typed over
  await field(page, 'In stock').fill('40');
  await page.goto('/en/admin/items');
  await db.$executeRaw`UPDATE "Product" SET stock = stock - 3 WHERE id = ${id}`;
  await page.goto(`/en/admin/items/${id}`);
  await expect(field(page, 'In stock')).toHaveValue('40');
  await save(page);
  await says(page, '3 were sold meanwhile. Now 37.');
  await expect(field(page, 'In stock')).toHaveValue('37');
  expect(await now()).toMatchObject({ stock: 37 });

  // One is broken, and just as many are sold: the page opens with the number that was typed, it is a change all the same
  await field(page, 'In stock').fill('36');
  await page.goto('/en/admin/items');
  await db.$executeRaw`UPDATE "Product" SET stock = stock - 1 WHERE id = ${id}`;
  await page.goto(`/en/admin/items/${id}`);
  await expect(bar(page)).toContainText('1 unsaved change');
  await save(page);
  await says(page, '1 was sold meanwhile. Now 35.');
  expect(await now()).toMatchObject({ stock: 35 });
});

test('signed out or without a connection: nothing that was typed is lost', async ({ page, context }) => {
  await open(page);
  const cookies = await context.cookies();
  await field(page, 'One sentence (English)').fill('Typed before.');

  await context.setOffline(true);
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came. Press Save again, nothing is saved twice.');
  await context.setOffline(false);
  await context.clearCookies();
  await save(page);
  await expect(bar(page)).toContainText('You are signed out');
  await expect(bar(page).getByRole('link', { name: 'Sign in' })).toHaveAttribute('target', '_blank');
  await expect(field(page, 'One sentence (English)')).toHaveValue('Typed before.');

  await context.addCookies(cookies); // signed in again in the other tab
  await save(page);
  await says(page, 'Saved');
  await expect(bar(page)).toBeEmpty();
});

test('on a weak signal nobody can type over the old number after "Save"', async ({ page }) => {
  const { now } = await open(page);
  const stock = field(page, 'In stock');
  await stock.fill('31');
  const seen = await watch(stock);
  await weakSignal(page);
  await save(page);
  await says(page, 'Saved');
  await expect(bar(page)).toBeEmpty();
  await expect(page.locator('.sheet[inert]')).toHaveCount(0);
  expect((await now()).stock).toBe(31);
  expect(await seen()).toEqual(['31']);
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

  await field(page, 'Price').fill('171'); // not saved, and then not wanted any more
  await ask.click();
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(page).toHaveURL('/en/admin/items');
  await says(page, `${name} was removed.`);
  await expect(row).toHaveCount(0);
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect(row).toHaveCount(1);
  expect((await now()).archivedAt).toBeNull();
});
