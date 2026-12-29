import { expect, test } from '@playwright/test';
import { db } from './database';
import { inEdge, pretend } from './device';
import { account, anotherAddress, stateOf, visitor } from './team';

// "Notify this device" of every new order, for one person of the team at one device

test.afterAll(() => db.$disconnect());

test.describe('the team', () => {
  test.use({ storageState: stateOf('staff') });

  test('switches it on and off for this device', async ({ page }) => {
    inEdge();
    await pretend(page, 'granted');
    await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
    const box = page.getByRole('checkbox', { name: 'Notify this device' });
    await expect(box).not.toBeChecked();
    await expect(page.locator('body')).not.toHaveAttribute('data-asked');
    await box.click();
    await expect(box).toBeChecked();
    const device = await page.evaluate(() => sessionStorage.getItem('device'));
    const count = () => db.pushSubscription.count({ where: { orderId: null, endpoint: { endsWith: `/${device}` } } });
    expect(await count()).toBe(1);
    await box.click();
    await expect(box).not.toBeChecked();
    expect(await count()).toBe(0);
  });

  test('a refusal is explained, and the switch stays off', async ({ page }) => {
    inEdge();
    await pretend(page, 'denied');
    await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
    await page.getByRole('checkbox', { name: 'Notify this device' }).click();
    await expect(page.getByText('This browser does not allow notifications.')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Notify this device' })).not.toBeChecked();
  });
});

test('whoever signs out hears nothing on this device any more', async ({ page, playwright, baseURL }) => {
  inEdge();
  const owner = await visitor(playwright.request, baseURL, stateOf('owner'));
  const person = await account(owner, `forgets-${test.info().project.name}`, 'staff');
  await owner.dispose();
  const headers = { origin: baseURL ?? '', ...anotherAddress() };
  expect((await page.request.post('/api/auth/sign-in/email', { data: person, headers })).ok()).toBe(true);
  await pretend(page, 'granted');
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  await page.getByRole('checkbox', { name: 'Notify this device' }).click();
  const count = () => db.pushSubscription.count({ where: { user: { email: person.email } } });
  await expect.poll(count).toBe(1);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('checkbox', { name: 'Notify this device' })).toBeChecked();

  // Without an answer nobody is signed out, and the device is not forgotten on one side only
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('.toast')).toContainText('Something went wrong');
  expect(await count()).toBe(1);
  await page.unroute('**/*');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  expect(await count()).toBe(0);
});

test('signed out already, in another tab for example: then the browser itself ends it', async ({
  page,
  playwright,
  baseURL,
}) => {
  inEdge();
  const owner = await visitor(playwright.request, baseURL, stateOf('owner'));
  const person = await account(owner, `was-out-${test.info().project.name}`, 'staff');
  await owner.dispose();
  const headers = { origin: baseURL ?? '', ...anotherAddress() };
  await page.request.post('/api/auth/sign-in/email', { data: person, headers });
  await pretend(page, 'granted');
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  await page.getByRole('checkbox', { name: 'Notify this device' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('notifies'))).toBeTruthy();
  await db.session.deleteMany({ where: { user: { email: person.email } } });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  const left = await page.evaluate(() => [localStorage.getItem('notifies'), sessionStorage.getItem('device')]);
  expect(left).toEqual([null, null]);
});
