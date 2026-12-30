import { expect, type Page, test } from '@playwright/test';
import { db, waitingOrder } from './database';
import { stateOf } from './team';
import { rememberShop, set } from './whole-shop';

// What the owner sets is in the shop at once. These tests change the shop, so they run alone

test.use({ storageState: stateOf('owner') });
let undo: () => Promise<unknown>;
test.beforeAll(async () => {
  undo = await rememberShop();
});
test.beforeEach(({ page }) => page.goto('/en/admin/settings', { waitUntil: 'networkidle' }));
test.afterEach(() => undo());
test.afterAll(() => db.$disconnect());

const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const block = (page: Page, name: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) });
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
async function save(page: Page) {
  await page.locator('.bar').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('Saved');
  await expect(page.locator('.bar')).toBeEmpty();
}

test('pause, fee and emirates', async ({ page }) => {
  await page.getByLabel('Pause new orders').check();
  await field(page, 'deliveryFeeFils').fill('45.50');
  await page.getByLabel('Fujairah').check();
  await expect(page.locator('.bar')).toContainText('3 unsaved changes');
  await save(page);
  await page.goto('/en/admin'); // so that nobody forgets it
  await expect(page.getByRole('main')).toContainText('The shop takes no new orders right now. Settings');
  await page.goto('/en');
  await expect(page.getByRole('main')).toContainText('We are not taking new orders right now.');
  await expect(page.getByRole('main')).toContainText('45.50');
  await page.goto('/en/about');
  await expect(page.getByRole('main')).toContainText('Fujairah');
});

test('a branch needs its four texts, and stands in the shop until it is closed', async ({ page }) => {
  const pickup = block(page, 'Pickup');
  await pickup.getByRole('button', { name: 'Add a branch' }).click();
  await expect(field(page, 'branches.3.nameEn')).toBeFocused();
  await page.keyboard.type('Al Reem');
  await page.keyboard.press('Enter'); // "Next" on a phone, it never saves half a branch
  await expect(field(page, 'branches.3.nameAr')).toBeFocused();
  await pickup.locator('summary').last().click(); // closed again, with three texts still missing
  await expect(field(page, 'branches.3.nameAr')).toBeHidden();
  await page.locator('.bar').getByRole('button', { name: 'Save' }).click();
  await expect(field(page, 'branches.3.nameAr')).toBeFocused();
  await expect(field(page, 'branches.3.nameAr')).toHaveAccessibleDescription('This is still missing.');
  await field(page, 'branches.3.nameAr').fill('الريم');
  await field(page, 'branches.3.addressEn').fill('Street 3, Al Reem');
  await field(page, 'branches.3.addressAr').fill('شارع 3، الريم');
  await save(page);
  await page.goto('/ar/about');
  await expect(page.getByRole('main')).toContainText('شارع 3، الريم');

  await page.goto('/en/admin/settings', { waitUntil: 'networkidle' });
  await pickup.locator('summary').last().click();
  await expect(pickup.getByRole('button', { name: 'Remove' })).toHaveCount(0); // an order may need it
  await pickup.locator('details').last().getByLabel('Open for pickup').uncheck();
  await save(page);
  await expect(pickup.locator('details').last()).toContainText('Al Reem');
  await page.goto('/en/about');
  await expect(page.getByRole('main')).not.toContainText('Al Reem');
});

test('"Next" on the keyboard passes over the rows that are closed', async ({ page }) => {
  await field(page, 'deliveryHoursAhead').press('Enter');
  await expect(field(page, 'pickupHoursAhead')).toBeFocused();
});

test('times: one too many is refused with its reason, the last hour ends at midnight', async ({ page }) => {
  const times = block(page, 'Times of day');
  await times.getByRole('button', { name: 'Add a time' }).click();
  await field(page, 'windows.4.from').fill('21:00');
  await field(page, 'windows.4.to').fill('00:00');
  await page.locator('.bar').getByRole('button', { name: 'Save' }).click();
  await expect(field(page, 'windows.4.from')).toBeFocused();
  await expect(field(page, 'windows.4.from')).toHaveAccessibleDescription('This time overlaps with another one.');
  await field(page, 'windows.4.from').fill('22:00');
  await expect(times.locator('summary').last()).toContainText('10 pm – 12 am');
  await save(page);
  await page.goto('/en/about');
  await expect(page.getByRole('main')).toContainText('12 am');
});

test('without any time nobody can order, and the page says so before saving', async ({ page }) => {
  const times = block(page, 'Times of day');
  for (let left = await times.locator('details').count(); left > 0; left--) {
    await times.locator('summary').first().click();
    await times.getByRole('button', { name: 'Remove' }).click();
  }
  await expect(times.getByRole('status')).toHaveText('Without a time of day nobody can order.');
  await expect(times.getByRole('button', { name: 'Add a time' })).toBeFocused();
  await press(page, 'Discard');
  await expect(times.locator('details')).toHaveCount(4);
});

test('a closed day says how many orders it has', async ({ page }) => {
  const dueFrom = new Date('2099-01-01T08:00:00Z');
  const { id, customerId } = await waitingOrder({ status: 'NEW', dueFrom, dueUntil: dueFrom });
  try {
    await page.reload({ waitUntil: 'networkidle' });
    await press(page, 'Add a day');
    await expect(field(page, 'closedDays.0')).toBeFocused();
    await page.locator('.bar').getByRole('button', { name: 'Save' }).click(); // it is not dropped without a word
    await expect(field(page, 'closedDays.0')).toHaveAccessibleDescription('Choose today or a later day.');
    await field(page, 'closedDays.0').fill('2020-01-01');
    await page.locator('.bar').getByRole('button', { name: 'Save' }).click();
    await expect(field(page, 'closedDays.0')).toHaveAccessibleDescription('Choose today or a later day.');
    await field(page, 'closedDays.0').fill('2099-01-01');
    await expect(field(page, 'closedDays.0')).toHaveAccessibleDescription(
      '1 order is due on this day. It stays as it is.',
    );
    await save(page);
  } finally {
    await db.order.delete({ where: { id } });
    await db.customer.delete({ where: { id: customerId } });
  }
});

test('two owners: what this one has not touched is not undone', async ({ page }) => {
  await field(page, 'nameEn').fill('LAYL Dubai');
  await set({ phone: '+97149999999', emirates: ['AJMAN'] }); // the other one saves first
  await save(page);
  expect(await db.storeSettings.findUnique({ where: { id: 1 } })).toMatchObject({
    nameEn: 'LAYL Dubai',
    phone: '+97149999999',
    emirates: ['AJMAN'],
  });
  await expect(field(page, 'phone')).toHaveValue('+971 4 999 9999');
});
