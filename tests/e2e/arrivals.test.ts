import { expect, test } from '@playwright/test';
import { db, waitingOrder } from './database';
import { stateOf } from './team';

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

test('a new order is heard and marked, also by whoever goes from page to page in between', async ({ page }) => {
  await page.addInitScript(() => {
    const silent = () => ({ connect: (next: unknown) => next, start: () => {}, stop: () => {}, frequency: {}, gain });
    const gain = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
    class Quiet {
      currentTime = 0;
      resume = async () => {};
      createGain = silent;
      createOscillator = () => {
        document.documentElement.dataset.tones = String(Number(document.documentElement.dataset.tones ?? 0) + 1);
        return silent();
      };
    }
    Object.assign(window, { AudioContext: Quiet });
  });
  const tones = page.locator('html');
  const first = await given();
  await page.goto('/en/admin/orders');
  await page.getByLabel('Sound for new orders').check(); // sounds once, so that one knows it
  await expect(tones).toHaveAttribute('data-tones', '1');
  const [one, two] = [await given(), await given()];
  await page.getByRole('link', { name: `Order ${first.number}`, exact: false }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${first.number}`);
  await expect(
    page
      .getByRole('main')
      .getByRole('status')
      .filter({ hasText: `Order ${one.number}` }),
  ).toContainText(String(two.number));
  await expect(tones).toHaveAttribute('data-tones', '2'); // one for both
  await page.goBack();
  await expect(page.locator(`#order-${one.number}`)).toBeVisible({ timeout: 15_000 }); // "Back" shows the list as it was
  await expect(tones).toHaveAttribute('data-tones', '2');
  await page.getByLabel('Sound for new orders').uncheck();
});
