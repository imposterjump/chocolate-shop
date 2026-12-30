import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { arrived, forgetCustomers, signedIn } from './customer';
import { db, waitingOrder } from './database';
import { inEdge, pretend } from './device';

// "Tell me when it leaves" and "Notify this device". No service of a browser is called: the page gets a made-up device,
// and the browser itself hands the message to our service worker

const mine: string[] = [];
test.afterAll(async () => {
  await db.order.deleteMany({ where: { contactEmail: { in: mine } } });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
  await forgetCustomers();
  await db.$disconnect();
});
async function given(data: Parameters<typeof waitingOrder>[0] = {}) {
  const order = await waitingOrder({ status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null, ...data });
  mine.push(order.contactEmail);
  return order;
}
const devicesOf = (orderId: string) => db.pushSubscription.count({ where: { orderId } });
const ask = (page: Page) => page.getByRole('button', { name: 'Tell me when it leaves' });

test('asked only after the tap, then this order is followed, also after a reload', async ({ page }) => {
  inEdge();
  const order = await given();
  await pretend(page, 'granted');
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await expect(ask(page)).toBeInViewport({ ratio: 1 });
  await expect(page.locator('body')).not.toHaveAttribute('data-asked');
  await ask(page).click();
  await expect(page.getByText('We will tell you on this device.')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-asked', '1');
  await expect(ask(page)).toHaveCount(0);
  expect(await devicesOf(order.id)).toBe(1);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText('We will tell you on this device.')).toBeVisible();
  const other = await given(); // another order is another question, but not one of the browser
  await page.goto(`/en/orders/${other.token}`, { waitUntil: 'networkidle' });
  await expect(ask(page)).toBeVisible();
});

test('refused: the email is named, and nothing is saved', async ({ page }) => {
  inEdge();
  const order = await given();
  await pretend(page, 'denied');
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await ask(page).click();
  await expect(page.getByText('Your browser does not allow notifications. We will email you instead.')).toBeVisible();
  expect(await devicesOf(order.id)).toBe(0);
});

test('a customer who signs out: the next one at this phone hears nothing of the order', async ({ page }) => {
  inEdge();
  const ahead = { dueFrom: new Date(Date.now() + 30 * 3_600_000), dueUntil: new Date(Date.now() + 33 * 3_600_000) };
  const { token } = await arrived(await signedIn(page), { status: 'NEW', ...ahead });
  await pretend(page, 'granted');
  await page.goto(`/en/orders/${token}`, { waitUntil: 'networkidle' });
  await ask(page).click();
  await expect(page.getByText('We will tell you on this device.')).toBeVisible();
  const left = () => page.evaluate(() => [localStorage.getItem('follows'), sessionStorage.getItem('device')]);
  expect(await left()).toEqual([expect.stringMatching(/^\d+$/), expect.any(String)]);
  await page.goto('/en/account', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/en');
  expect(await left()).toEqual([null, null]);
});

test('allowed once, and taken away again in the settings of the browser: the email is named', async ({ page }) => {
  inEdge();
  const order = await given();
  await pretend(page, 'granted');
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await ask(page).click();
  await expect(page.getByText('We will tell you on this device.')).toBeVisible();
  // Whoever takes it away ends it, and it does not come back with the permission
  await page.evaluate(() => sessionStorage.removeItem('device'));
  await page.evaluate(() => sessionStorage.setItem('permission', 'denied'));
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText('Your browser does not allow notifications. We will email you instead.')).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('permission', 'granted'));
  await page.reload({ waitUntil: 'networkidle' });
  await expect(ask(page)).toBeVisible();

  // Another order is followed with a new address. What was promised to the old one is not promised any more
  const other = await given();
  await page.goto(`/en/orders/${other.token}`, { waitUntil: 'networkidle' });
  await ask(page).click();
  await expect(page.getByText('We will tell you on this device.')).toBeVisible();
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await expect(ask(page)).toBeVisible();
});

test('allowed, but the browser gives no device: the email is named, and nothing is saved', async ({ page }) => {
  inEdge();
  const order = await given();
  await pretend(page, 'granted', true);
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await ask(page).click();
  await expect(page.getByText('We will email you instead.')).toBeVisible();
  expect(await devicesOf(order.id)).toBe(0);
});

test.describe('inside Instagram', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Instagram 350.0',
  });
  test('nothing is asked and nothing is explained, also not for a moment', async ({ page, request }) => {
    const order = await given();
    const html = await (await request.get(`/en/orders/${order.token}`)).text();
    expect(html).toContain(String(order.number));
    expect(html).not.toMatch(/<button[^>]*>Tell me when it leaves|<p[^>]*>On an iPhone, tap/);
    await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
    await expect(ask(page)).toHaveCount(0);
    await expect(page.getByText('On an iPhone, tap Share')).toHaveCount(0);
  });
});

test('closed without an answer: it can be pressed again', async ({ page }) => {
  inEdge();
  const order = await given();
  await pretend(page, 'default');
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  for (const times of ['1', '2']) {
    await ask(page).click();
    await expect(page.locator('body')).toHaveAttribute('data-asked', times);
    await expect(ask(page)).not.toHaveAttribute('aria-busy');
  }
});

test('an iPhone is told how it works, and not before nothing else is to be said', async ({ page }) => {
  test.skip(test.info().project.name !== 'iphone', 'Only there');
  const order = await given();
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await expect(page.getByText('On an iPhone, tap Share')).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
});

test('what has left, is late or is over asks for nothing', async ({ page }) => {
  const hours = (n: number) => new Date(Date.now() + n * 3_600_000);
  for (const data of [
    { status: 'OUT_FOR_DELIVERY' as const },
    { status: 'CANCELLED' as const },
    { dueFrom: hours(-5), dueUntil: hours(-2) },
  ]) {
    const order = await given(data);
    await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
    await expect(page.getByText('On an iPhone, tap Share')).toHaveCount(0);
  }
});

/** What the test uses inside the service worker. */
declare const self: EventTarget & {
  registration: ServiceWorkerRegistration;
  clients: { openWindow: (url: string) => Promise<null> };
  count: number;
  opened: string[];
};

/** The browser hands a message to the service worker, as if it had come from its service. */
async function deliver(context: BrowserContext, page: Page, note: object) {
  const browser = await context.newCDPSession(page);
  const id = new Promise<string>((found) =>
    browser.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const [first] = registrations;
      if (first) found(first.registrationId);
    }),
  );
  await browser.send('ServiceWorker.enable');
  const origin = new URL(page.url()).origin;
  const data = JSON.stringify(note);
  await browser.send('ServiceWorker.deliverPushMessage', { origin, registrationId: await id, data });
}

test('the message is shown, the next one takes its place, and pressing it opens the order', async ({
  page,
  context,
}) => {
  inEdge();
  const order = await given();
  await context.grantPermissions(['notifications']);
  await page.goto(`/en/orders/${order.token}`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  const [worker] = context.serviceWorkers();
  if (!worker) throw new Error('No service worker');
  // Whoever asks the browser what it shows while a message is on its way to the screen, makes it forget the message. So the
  // worker counts what it has shown. And only a real tap may open a window, so it writes down which one it would be
  await worker.evaluate(() => {
    const show = self.registration.showNotification.bind(self.registration);
    Object.assign(self, { count: 0, opened: [] });
    self.registration.showNotification = async (...all) => {
      await show(...all);
      self.count++;
    };
    self.clients.openWindow = async (url) => {
      self.opened.push(String(url));
      return null;
    };
  });
  const url = `/en/orders/${order.token}`;
  const send = async (title: string, url: string) => {
    const before = await worker.evaluate(() => self.count);
    await deliver(context, page, { title, url, tag: `order ${order.number}`, lang: 'en', dir: 'ltr' });
    await expect.poll(() => worker.evaluate(() => self.count)).toBe(before + 1);
    return worker.evaluate(async () => (await self.registration.getNotifications()).map(({ title }) => title));
  };
  const press = () =>
    worker.evaluate(async () => {
      const [notification] = await self.registration.getNotifications();
      const work: Promise<unknown>[] = [];
      const waitUntil = (promise: Promise<unknown>) => work.push(promise);
      self.dispatchEvent(Object.assign(new Event('notificationclick'), { notification, waitUntil }));
      await Promise.all(work);
      return self.opened;
    });
  expect(await send('On its way', url)).toEqual(['On its way']);
  expect(await send('Delivered', url)).toEqual(['Delivered']);
  await page.goto('/en/about');
  const address = new URL(url, page.url()).href;
  expect(await press()).toEqual([address]);
  expect(await send('A trap', 'https://evil.example/en')).toEqual(['A trap']);
  expect(await press()).toEqual([address]); // nothing more
});
