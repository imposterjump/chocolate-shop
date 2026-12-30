import { expect, type Page, test } from '@playwright/test';
import type { Order } from '../../src/generated/prisma/client';
import { addDays, atDubai, dubaiDay } from '../../src/lib/dates';
import { db, waitingOrder } from './database';
import { openSlowly } from './slow';
import { stateOf } from './team';

// The order desk: one order from the list to "delivered", and two people at the same one

test.use({ storageState: stateOf('staff') });
const mine: string[] = [];
test.afterAll(async () => {
  await db.order.deleteMany({ where: { contactEmail: { in: mine } } });
  await db.customer.deleteMany({ where: { email: { in: mine } } });
  await db.$disconnect();
});

const HOUR = 3_600_000;
const hours = (n: number) => new Date(Date.now() + n * HOUR);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const read = ({ id }: Order) => db.order.findUniqueOrThrow({ where: { id }, include: { events: true } });
/** The large button, as soon as it has rested from the step before. */
async function step(page: Page, name: string) {
  await expect(button(page, name)).not.toHaveAttribute('aria-busy');
  await button(page, name).click();
}
const main = (page: Page) => page.locator('main');
const history = (page: Page) => page.locator('.details ol').last();

/** An order in cash for tomorrow with a name in chocolate and a card without words. */
async function given(data: Parameters<typeof waitingOrder>[0] = {}) {
  const card = { nameEn: 'Greeting card', nameAr: 'بطاقة تهنئة', unitPriceFils: 800, text: 'مبروك سارة' };
  const box = {
    nameEn: 'The Rose Box',
    nameAr: 'علبة الورد',
    quantity: 2,
    unitPriceFils: 15_500,
    lineTotalFils: 31_800,
  };
  const order = await waitingOrder({
    status: 'NEW',
    paymentMethod: 'CASH',
    paymentExpiresAt: null,
    dueFrom: hours(25),
    dueUntil: hours(28),
    driverNote: 'Ring twice',
    items: { create: [{ ...box, inscription: 'سارة', extras: { create: [card] } }] },
    events: { create: { type: 'STATUS', by: 'CUSTOMER', toStatus: 'NEW' } },
    payments: {},
    ...data,
  });
  mine.push(order.contactEmail);
  return order;
}
const open = async (page: Page, order: Order) => {
  await page.goto(`/en/admin/orders/${order.number}`, { waitUntil: 'networkidle' });
};

test('from the list to delivered, one large button after the other', async ({ page }) => {
  const order = await given();
  await page.goto(`/en/admin/orders?q=${order.number}`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: `Order ${order.number}` }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${order.number}\\?q=${order.number}$`)); // the way back keeps the search
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${order.number}`);

  const details = page.locator('.details');
  await expect(details).toContainText('2 × The Rose Box');
  for (const words of ['سارة', 'مبروك سارة', 'Ring twice'])
    await expect(details.getByText(words, { exact: true })).toBeVisible();
  await expect(details).toContainText('Collect in cash');
  await expect(details.getByRole('link', { name: 'Open the map' })).toHaveAttribute(
    'href',
    /^https:\/\/www\.google\.com\/maps/,
  );

  await step(page, 'Start preparing');
  await step(page, 'Send out');
  const question = page.getByRole('dialog');
  await expect(question).toContainText(/Send it out today\?.*It is due .+ between/); // it is due tomorrow
  await question.getByRole('button', { name: 'Not yet' }).click();
  expect((await read(order)).status).toBe('PREPARING');
  await step(page, 'Send out');
  await expect(question.getByRole('button', { name: 'Send out' })).not.toHaveAttribute('aria-busy');
  await question.getByRole('button', { name: 'Send out' }).click();
  await step(page, 'Mark as delivered');
  await expect(details).toContainText('Payment received');
  await expect(details).not.toContainText('Collect in cash');
  expect(await read(order)).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
  await expect(history(page)).toContainText('On the way → Delivered');
});

test('two quick taps are one step: what is sent out nobody can take back', async ({ page }) => {
  const order = await given({ dueFrom: hours(-1), dueUntil: hours(2) }); // due today, so nothing is asked
  await open(page, order);
  // The second tap comes from the page itself, at once and 0.7 seconds later: a test under load is slower than a hand
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const now = () => document.querySelector<HTMLElement>('.details .bar .btn');
        const watch = new MutationObserver(() => {
          if (now()?.textContent !== 'Send out') return;
          watch.disconnect();
          now()?.click();
          setTimeout(() => {
            now()?.click();
            done();
          }, 700);
        });
        watch.observe(document.body, { subtree: true, childList: true, characterData: true });
        now()?.click();
      }),
  );
  await expect(button(page, 'Send out')).not.toHaveAttribute('aria-busy');
  expect((await read(order)).status).toBe('PREPARING');
  await button(page, 'Send out').click();
  await expect(button(page, 'Mark as delivered')).toBeVisible();
});

test('two quick taps do not answer the question whether it leaves early', async ({ page }) => {
  const order = await given({ status: 'PREPARING' });
  await open(page, order);
  await button(page, 'Send out').click();
  const question = page.getByRole('dialog', { name: 'Send it out today?' });
  const go = question.getByRole('button', { name: 'Send out' });
  await go.click(); // where the thumb still is
  await expect(go).toHaveAttribute('aria-busy', 'true');
  await expect(go).not.toHaveAttribute('aria-busy');
  expect((await read(order)).status).toBe('PREPARING');
  await go.click();
  await expect(button(page, 'Mark as delivered')).toBeVisible();
});

test('a step that a colleague made rests here too, however long the phone has slept', async ({ page }) => {
  const order = await given({ dueFrom: hours(-1), dueUntil: hours(2) });
  await open(page, order);
  await expect(button(page, 'Start preparing')).not.toHaveAttribute('aria-busy'); // an order that was just opened never rests
  await db.order.update({ where: { id: order.id }, data: { status: 'PREPARING' } });
  // The page brings the news by itself. Whoever wanted to press "Start preparing" in that moment sends nothing out
  await expect(button(page, 'Send out')).toHaveAttribute('aria-busy', 'true', { timeout: 15_000 });
  await expect(button(page, 'Send out')).not.toHaveAttribute('aria-busy');
});

test('a time that the owner has moved is a new one for the order', async ({ page }) => {
  const window = await db.timeWindow.findFirstOrThrow({ orderBy: { startMinute: 'asc' } });
  const day = addDays(dubaiDay(new Date()), 2);
  const [dueFrom, dueUntil] = [atDubai(day, window.startMinute + 60), atDubai(day, window.endMinute + 60)];
  const order = await given({ status: 'OUT_FOR_DELIVERY', dueFrom, dueUntil, windowId: window.id });
  await open(page, order);
  await button(page, 'Change status').click();
  const question = page.getByRole('dialog');
  await question.getByRole('radio', { name: 'Preparing' }).check();
  await expect(question.getByLabel('Day')).toHaveValue(day);
  await expect(question.getByRole('checkbox', { name: 'Tell the customer' })).toBeChecked();
  await expect(question).not.toContainText('The customer hears nothing');
});

test('a wrong step taken back: the page says whether the customer hears of it', async ({ page }) => {
  const window = await db.timeWindow.findFirstOrThrow({ orderBy: { startMinute: 'asc' } });
  const day = addDays(dubaiDay(new Date()), 2);
  const [dueFrom, dueUntil] = [atDubai(day, window.startMinute), atDubai(day, window.endMinute)];
  const order = await given({ status: 'OUT_FOR_DELIVERY', dueFrom, dueUntil, windowId: window.id });
  await open(page, order);
  await button(page, 'Change status').click();
  const question = page.getByRole('dialog', { name: 'Change status' });
  const change = question.getByRole('button', { name: 'Change status' });
  const tell = question.getByRole('checkbox', { name: 'Tell the customer' });
  await change.click();
  await expect(question.getByRole('alert')).toHaveText('Choose the new status first.');
  await question.getByRole('radio', { name: 'Preparing' }).check();
  await expect(question.getByRole('alert')).toHaveCount(0);
  await expect(question).toContainText('The customer hears nothing, the time stays the same.');
  await expect(tell).toHaveCount(0);
  await expect(change).toBeInViewport({ ratio: 1 }); // however long the dialog has become
  await question.getByLabel('Day').selectOption({ index: 1 });
  await expect(question.getByLabel('Day')).not.toHaveValue(day);
  await expect(tell).toBeChecked();
  await question.getByLabel('Day').selectOption(day);
  await change.click();
  await expect(question).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('Done.'); // the status stands above, out of sight
  expect(await read(order)).toMatchObject({ status: 'PREPARING', dueFrom, timeChangedAt: null });
});

test('the details: what is missing is shown, and the last note stands above', async ({ page }) => {
  const order = await given();
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, order);
  await button(page, 'Edit details').click();
  const question = page.getByRole('dialog', { name: 'Edit details' });
  await question.getByLabel('Area').fill('');
  await question.getByRole('button', { name: 'Save' }).click();
  await expect(question.getByLabel('Area')).toBeFocused();
  await expect(question.getByLabel('Area')).toBeInViewport({ ratio: 1 });
  await question.getByLabel('Area').fill('Jumeirah 1');
  await question.getByRole('button', { name: 'Save' }).click();
  await expect(question).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('Saved'); // the address stands above, out of sight
  await expect(page.locator('.details')).toContainText('Jumeirah 1');

  for (const words of ['Ring once', 'Call her first']) {
    await page.getByLabel('Note for the team').fill(words);
    await button(page, 'Add note').click();
    await expect(history(page)).toContainText(words);
  }
  await page.goto('about:blank'); // whoever comes back begins at the top
  await open(page, order);
  const note = page.locator('.details').getByText('Call her first', { exact: true });
  await expect(note).toHaveCount(1);
  await expect(note).toBeInViewport(); // and the older one only in the history
});

test('two people at one order: the second one reads who was faster, and nothing happens twice', async ({
  page,
  context,
}) => {
  const order = await given();
  const other = await context.newPage();
  await Promise.all([open(page, order), open(other, order)]);
  await button(page, 'Start preparing').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Send out')).toBeFocused(); // the next step is the same button
  await button(other, 'Start preparing').click();
  await expect(other.locator('.toast').getByText('changed this at')).toBeVisible();
  await expect(button(other, 'Send out')).toBeVisible();
  expect((await read(order)).events).toHaveLength(2);
});

test('a colleague is faster while a question is open: nothing typed is lost, and the answer names them', async ({
  page,
}) => {
  const order = await given();
  await open(page, order);
  const status = (to: 'PREPARING' | 'DELIVERED') => {
    const events = { create: { type: 'STATUS' as const, by: 'TEAM' as const, toStatus: to } };
    return db.order.update({ where: { id: order.id }, data: { status: to, events } });
  };
  await button(page, 'Change status').click();
  const question = page.getByRole('dialog', { name: 'Change status' });
  await question.getByRole('radio', { name: 'Cancelled' }).check();
  await question.getByLabel('Note').fill('She called');
  await status('PREPARING');
  await expect(page.locator('.details .bar .btn')).toHaveText('Send out', { timeout: 20_000 }); // the news is here
  await expect(question.getByLabel('Note')).toHaveValue('She called');
  await question.getByRole('button', { name: 'Change status' }).click();
  await expect(page.locator('.toast').getByText('changed this at')).toBeVisible();
  await expect(question).toHaveCount(0);

  await button(page, 'Edit details').click();
  const edit = page.getByRole('dialog', { name: 'Edit details' });
  await edit.getByLabel('Name', { exact: true }).fill('Sara Khan');
  await status('DELIVERED');
  await expect(page.locator('.details .bar .btn')).toHaveCount(0, { timeout: 20_000 });
  await expect(edit.getByLabel('Name', { exact: true })).toHaveValue('Sara Khan');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(edit).toHaveCount(0);
  await expect(button(page, 'Edit details')).toHaveCount(0);
  expect(await read(order)).toMatchObject({ status: 'DELIVERED', contactName: order.contactName });
});

test('back from "On the way" asks for a time, and cancelling says what it brings with it', async ({ page }) => {
  const order = await given({ status: 'OUT_FOR_DELIVERY', dueFrom: hours(-5), dueUntil: hours(-2) });
  await open(page, order);
  await expect(page.locator('.details').getByText('late', { exact: true })).toBeVisible();
  const question = page.getByRole('dialog', { name: 'Change status' });
  const ask = async (status: string) => {
    await button(page, 'Change status').click();
    await question.getByRole('radio', { name: status }).check();
  };
  await ask('Preparing');
  await expect(question.getByRole('combobox')).toHaveCount(2);
  await question.getByLabel('Note').fill('Nobody was at home');
  await question.getByRole('button', { name: 'Change status' }).click();
  await expect(question).toHaveCount(0);
  const moved = await read(order);
  expect(moved.status).toBe('PREPARING');
  expect(moved.dueUntil.getTime()).toBeGreaterThan(Date.now());
  await expect(history(page)).toContainText('Nobody was at home');

  await ask('Cancelled');
  await expect(question).toContainText('The chocolates go back into stock.');
  await expect(question.getByRole('combobox')).toHaveCount(0);
  await question.getByRole('button', { name: 'Leave it' }).click();
  expect((await read(order)).status).toBe('PREPARING');
});

test('the team sees which email was not sent, sends it again, and decides whether the customer is told', async ({
  page,
}) => {
  const placed = { type: 'STATUS' as const, by: 'CUSTOMER' as const, toStatus: 'NEW' as const };
  const mail = { type: 'NOTIFICATION' as const, by: 'SYSTEM' as const };
  const events = {
    create: [placed, { ...mail, message: 'received', failed: true }, { ...mail, message: 'team' }],
  };
  const order = await given({ events });
  await open(page, order);
  const details = page.locator('.details');
  const failed = `Email not sent: We have your order ${order.number}`;
  await expect(details.getByRole('status').getByText(failed)).toBeVisible();
  await expect(history(page).getByRole('listitem')).toHaveCount(3);
  await expect(button(page, 'Send again')).toHaveCount(1); // not the one to the team, which has gone out
  await button(page, 'Send again').click();
  // Whether a mail server is there is not the question here: how it went stands in the history, under the name of the team
  await expect(history(page).getByRole('listitem')).toHaveCount(4, { timeout: 15_000 });
  const last = (await read(order)).events.sort((a, b) => +a.createdAt - +b.createdAt).at(-1);
  expect(last).toMatchObject({ type: 'NOTIFICATION', by: 'TEAM', message: 'received' });

  await button(page, 'Change status').click();
  const question = page.getByRole('dialog', { name: 'Change status' });
  const tell = question.getByRole('checkbox', { name: 'Tell the customer' });
  await question.getByRole('radio', { name: 'Preparing' }).check();
  await expect(tell).toHaveCount(0); // nobody writes to a customer that the kitchen has begun
  await question.getByRole('radio', { name: 'Cancelled' }).check();
  await expect(tell).toBeChecked();
  await tell.uncheck();
  await question.getByRole('button', { name: 'Change status' }).click();
  await expect(question).toHaveCount(0);
  const { status, events: after } = await read(order);
  expect([status, after.filter(({ message }) => message === 'cancelled')]).toEqual(['CANCELLED', []]);
});

test('a pickup shows its branch instead of an address, in its own words', async ({ page }) => {
  const branch = await db.branch.findFirstOrThrow({ orderBy: { position: 'asc' } });
  const nobody = { emirate: null, area: null, addressLine: null, driverNote: null };
  const isFree = { deliveryFeeFils: 0, totalFils: 31_800 };
  await open(page, await given({ ...nobody, ...isFree, branchId: branch.id, status: 'PREPARING' }));
  await expect(page.locator('.details').getByText(branch.nameEn, { exact: true })).toBeVisible();
  await button(page, 'Mark as ready').click(); // a day early too: it waits in the branch
  await expect(button(page, 'Mark as picked up')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveCount(0);
});

test('a note for the team stays with the team, and staff cannot give money back', async ({ page, browser }) => {
  const paid = { provider: 'demo', status: 'PAID' as const, amountFils: 31_800 };
  const payments = { create: [1, 2].map((n) => ({ ...paid, providerRef: `desk-${crypto.randomUUID()}-${n}` })) };
  const order = await given({ paymentMethod: 'CARD', paymentStatus: 'PAID', status: 'CANCELLED', payments });
  await open(page, order);
  await page.getByLabel('Note for the team').fill('Call her first');
  await button(page, 'Add note').click();
  await expect(history(page)).toContainText('Call her first');
  await expect(page.getByLabel('Note for the team')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Mark as given back' })).toHaveCount(0);

  const asOwner = await browser.newPage({ storageState: stateOf('owner') });
  await open(asOwner, order);
  const giveBack = asOwner.getByRole('button', { name: 'Mark as given back' });
  await expect(giveBack).toHaveCount(2);
  const question = asOwner.getByRole('dialog'); // nothing in the shop can undo it
  await giveBack.first().click();
  await expect(question).toContainText('AED 318 must have gone back to the customer already');
  await question.getByRole('button', { name: 'Not yet' }).click();
  await expect(giveBack).toHaveCount(2);
  for (const left of [1, 0]) {
    await giveBack.first().click();
    await question.getByRole('button', { name: 'Mark as given back' }).click();
    await expect(question).toHaveCount(0);
    await expect(giveBack).toHaveCount(left);
  }
  expect((await read(order)).paymentStatus).toBe('REFUNDED');
  await asOwner.goto(`/en/orders/${order.token}`);
  await expect(asOwner.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(asOwner.getByText('Call her first')).toHaveCount(0);
  await asOwner.close();
});

test('before the page has started: what is typed is not lost, and whoever has scrolled stays there', async ({
  page,
}) => {
  const order = await given();
  const start = await openSlowly(page, `/en/admin/orders/${order.number}`);
  const note = page.getByLabel('Note for the team');
  await note.fill('Call her first');
  await note.evaluate((field) => field.scrollIntoView({ block: 'center' }));
  const before = await note.boundingBox();
  await start();
  expect(await note.boundingBox()).toEqual(before);
  await button(page, 'Add note').click();
  await expect(history(page)).toContainText('Call her first');
});

test('on a phone the order stands alone and begins at its top, beside the list nothing moves', async ({ page }) => {
  const order = await given();
  const list = page.locator('.orders');
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/en/admin/orders', { waitUntil: 'networkidle' });
  const link = page.getByRole('link', { name: `Order ${order.number}` });
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page.locator('.details')).toBeVisible();
  await expect(list).toBeHidden();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(list).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const address of ['/en/admin/orders', `/en/admin/orders?q=${order.number}`]) {
    await page.goto(address, { waitUntil: 'networkidle' }); // many orders, and only this one
    await link.scrollIntoViewIfNeeded();
    const tops = () =>
      page.evaluate(() =>
        ['.sheet-head', '.orders'].map((one) => document.querySelector(one)?.getBoundingClientRect().top),
      );
    const before = await tops();
    await link.click();
    await expect(page.locator('.details')).toBeInViewport();
    await expect(list).toBeVisible();
    expect(await tops()).toEqual(before);
  }
});

test('the slip never says what anything has cost, only what has to be collected', async ({ page }) => {
  const order = await given();
  await page.addInitScript(() =>
    Object.assign(window, { print: () => document.body.setAttribute('data-printed', '') }),
  );
  await open(page, order);
  await page.getByRole('link', { name: 'Print', exact: true }).click();
  await expect(page).toHaveURL(`/en/admin/orders/${order.number}?print=1`);
  await expect(page.locator('body')).toHaveAttribute('data-printed'); // it asks the printer by itself
  const slip = page.locator('.slip');
  await expect(slip).toContainText('Collect in cash');
  await expect(slip.getByText('185', { exact: true })).toHaveCount(1); // the total
  await expect(slip).not.toContainText(/AED (155|318)/); // and neither the price of a box nor their sum
  await expect(page.locator('.sidebar')).toBeHidden();
  await db.order.update({ where: { id: order.id }, data: { paymentMethod: 'CARD', paymentStatus: 'PAID' } });
  await page.reload();
  await expect(slip).toContainText('Nothing to collect');
  await expect(slip.getByText('185', { exact: true })).toHaveCount(0); // the number of an order may hold these digits too
});

test('what to make: words stand with their order, and an order that has left is not on it', async ({ page }) => {
  const time = { dueFrom: hours(24 * 9), dueUntil: hours(24 * 9 + 3) }; // a day of its own
  const [stays, leaves] = [await given(time), await given(time)];
  await db.order.update({ where: { id: leaves.id }, data: { status: 'OUT_FOR_DELIVERY' } });
  const day = new Date(+time.dueFrom + 4 * HOUR).toISOString().slice(0, 10);
  await page.goto(`/en/admin/orders/prepare?day=${day}`);
  await expect(main(page)).toContainText(/2 ×\s*The Rose Box/);
  await expect(main(page)).toContainText(`The Rose Box, ${stays.number}`);
  await expect(main(page)).toContainText('مبروك سارة');
  await expect(main(page)).not.toContainText(String(leaves.number));
  await expect(main(page).locator('[aria-current=page]')).toHaveCount(1);
  await page.goto('/en/admin/orders/prepare?day=2020-01-01');
  await expect(main(page)).toContainText('Nothing to make on this day.');
});
