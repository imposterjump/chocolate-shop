import { expect, type Page, test } from '@playwright/test';
import { db, waitingOrder } from './database';
import { goTo, stateOf } from './team';

// Alone: every order that another test places in the meantime would sound as well

test.use({ storageState: stateOf('staff') });
const mine: string[] = [];
test.afterAll(async () => {
  await db.order.deleteMany({ where: { contactEmail: { in: mine } } });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
  await db.$disconnect();
});
async function given() {
  const order = await waitingOrder({ status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} });
  mine.push(order.contactEmail);
  return order;
}

const tones = (page: Page) => page.locator('html');
const sound = (page: Page) => page.getByLabel('Sound for new orders');
/** Counts what would be heard, and keeps what has allowed it. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const silent = () => ({ connect: (next: unknown) => next, start: () => {}, stop: () => {}, frequency: {}, gain });
    const gain = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
    class Quiet {
      currentTime = 0;
      resume = async () => {
        document.documentElement.dataset.allowed = window.event?.type;
      };
      createGain = silent;
      createOscillator = () => {
        document.documentElement.dataset.tones = String(Number(document.documentElement.dataset.tones ?? 0) + 1);
        return silent();
      };
    }
    Object.assign(window, { AudioContext: Quiet });
  });

test('a new order is heard and marked, also by whoever goes from page to page in between', async ({ page }) => {
  await listen(page);
  const first = await given();
  await page.goto('/en/admin/settings/me');
  await sound(page).check(); // sounds once, so that one knows it
  await expect(tones(page)).toHaveAttribute('data-tones', '1');
  await goTo(page, 'Orders');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Orders');
  const [one, two] = [await given(), await given()];
  await page.getByRole('link', { name: `Order ${first.number}`, exact: false }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${first.number}`);
  await expect(
    page
      .getByRole('main')
      .getByRole('status')
      .filter({ hasText: `Order ${one.number}` }),
  ).toContainText(String(two.number));
  await expect(tones(page)).toHaveAttribute('data-tones', '2'); // one for both
  await page.goBack();
  await expect(page.locator(`#order-${one.number}`)).toBeVisible({ timeout: 15_000 }); // "Back" shows the list as it was
  await expect(tones(page)).toHaveAttribute('data-tones', '2');
});

// A browser is silent until somebody has touched the page, and for a finger only the end of a tap counts
test('after a reload the first tap on the orders allows the sound again', async ({ page }) => {
  await listen(page);
  await page.goto('/en/admin/settings/me');
  await sound(page).check();
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  await expect(tones(page)).not.toHaveAttribute('data-allowed');
  await page.getByRole('heading', { level: 1 }).tap();
  await expect(tones(page)).toHaveAttribute('data-allowed', 'click');
  await page.goto('/en/admin/settings/me');
  await expect(sound(page)).toBeChecked(); // the switch knows it after a reload
  await sound(page).uncheck();
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1 }).tap();
  await expect(tones(page)).not.toHaveAttribute('data-allowed'); // nobody has asked for it
});

test('switched on in another tab, the next tap on the open orders allows the sound', async ({ page, context }) => {
  await listen(page);
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  const other = await context.newPage();
  await other.goto('/en/admin/settings/me');
  await sound(other).check();
  await page.bringToFront();
  await page.getByRole('heading', { level: 1 }).tap();
  await expect(tones(page)).toHaveAttribute('data-allowed', 'click');
});
