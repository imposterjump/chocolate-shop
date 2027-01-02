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
/** The question after "Cancel order", and the button in it that has the same name. */
const cancelling = (page: Page) => page.getByRole('dialog', { name: 'Cancel this order?' });
const cancel = (page: Page) => cancelling(page).getByRole('button', { name: 'Cancel order' });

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
/** A colleague changes the status in the shop, with what is written down about it. */
const colleague = ({ id }: Order, to: 'PREPARING' | 'DELIVERED') =>
  db.order.update({
    where: { id },
    data: { status: to, events: { create: { type: 'STATUS', by: 'TEAM', toStatus: to } } },
  });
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
  await expect(details).toContainText(/Placed today, \d/);
  const link = (name: string) => details.getByRole('link', { name });
  await expect(link('Open the map')).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps/);
  await expect(link(order.contactEmail)).toHaveAttribute('href', `mailto:${order.contactEmail}`);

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
  await question.getByLabel('Day').selectOption(addDays(day, 1)); // by its date: late in the evening today is not in the list any more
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
  await expect(history(page).getByRole('listitem').first()).toContainText(/changed the details\s*address$/);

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
  await button(page, 'Change status').click();
  const question = page.getByRole('dialog', { name: 'Change status' });
  await question.getByRole('radio', { name: 'On the way' }).check();
  await question.getByLabel('Note for the team').fill('She called');
  await colleague(order, 'PREPARING');
  await expect(page.locator('.details .bar .btn')).toHaveText('Send out', { timeout: 20_000 }); // the news is here
  await expect(question.getByLabel('Note for the team')).toHaveValue('She called');
  await question.getByRole('button', { name: 'Change status' }).click();
  await expect(page.locator('.toast').getByText('changed this at')).toBeVisible();
  await expect(question).toHaveCount(0);

  await button(page, 'Edit details').click();
  const edit = page.getByRole('dialog', { name: 'Edit details' });
  await edit.getByLabel('Name', { exact: true }).fill('Sara Khan');
  await colleague(order, 'DELIVERED');
  await expect(page.locator('.details .bar .btn')).toHaveCount(0, { timeout: 20_000 });
  await expect(edit.getByLabel('Name', { exact: true })).toHaveValue('Sara Khan');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(edit).toHaveCount(0);
  await expect(button(page, 'Edit details')).toHaveCount(0);
  expect(await read(order)).toMatchObject({ status: 'DELIVERED', contactName: order.contactName });
});

test('somebody calls to cancel while a colleague hands it over: whoever presses reads it, and nothing is cancelled', async ({
  page,
}) => {
  const order = await given({ status: 'OUT_FOR_DELIVERY' });
  await open(page, order);
  await button(page, 'Cancel order').click();
  await cancelling(page).getByLabel('Note for the team').fill('She called');
  await colleague(order, 'DELIVERED');
  await expect(page.locator('.details .bar .btn')).toHaveCount(0, { timeout: 20_000 });
  await expect(cancelling(page).getByLabel('Note for the team')).toHaveValue('She called');
  await cancel(page).click();
  await expect(page.locator('.toast').getByText('changed this at')).toBeVisible();
  await expect(cancelling(page)).toHaveCount(0);
  await expect(button(page, 'Cancel order')).toHaveCount(0); // delivered: nothing to cancel any more
  expect((await read(order)).status).toBe('DELIVERED');
});

test('cancelled for somebody who calls: one question that says where the box is, and the customer hears of it', async ({
  page,
  browserName,
}) => {
  const order = await given({ status: 'OUT_FOR_DELIVERY' });
  await open(page, order);
  await button(page, 'Cancel order').click();
  await expect(cancelling(page)).toContainText('It is on its way already. The chocolates go back into stock.');
  await expect(cancelling(page)).not.toContainText('has paid');
  const tell = cancelling(page).getByRole('checkbox', { name: 'Tell the customer' });
  await expect(tell).toBeChecked();
  await expect(tell).toBeFocused(); // not the note: the keyboard of the phone would cover the buttons
  await expect(cancelling(page).getByRole('textbox')).toHaveAccessibleName('Note for the team (optional)'); // never sent
  await cancelling(page).getByRole('button', { name: 'Keep it' }).click();
  await expect(cancelling(page)).toHaveCount(0);
  expect((await read(order)).status).toBe('OUT_FOR_DELIVERY');

  await button(page, 'Cancel order').click();
  await cancelling(page).getByLabel('Note for the team').fill('She called');
  await cancel(page).click();
  await expect(page.locator('.toast')).toContainText('The order is cancelled.');
  await expect(cancelling(page)).toHaveCount(0);
  await expect(button(page, 'Cancel order')).toHaveCount(0);
  if (browserName !== 'webkit') {
    await page.keyboard.press('Tab'); // the button that was pressed is gone, and the keyboard goes on from there
    await expect(button(page, 'Change status')).toBeFocused();
  }
  await expect(history(page)).toContainText('On the way → Cancelled');
  await expect(history(page)).toContainText('She called');
  // Whether a mail server is there is not the question here: the shop has written to the customer
  const written = async () => (await read(order)).events.filter(({ message }) => message === 'cancelled').length;
  await expect.poll(written, { timeout: 15_000 }).toBe(1);
  await button(page, 'Change status').click(); // one way to cancel, and it is not in this list
  await expect(page.getByRole('dialog').getByRole('radio')).toHaveCount(4);
});

test('cancelling what is paid: the staff read that the owner gives the money back, and the owner finds it', async ({
  page,
  browser,
}) => {
  const payments = {
    create: { provider: 'demo', status: 'PAID' as const, amountFils: 18_500, providerRef: crypto.randomUUID() },
  };
  const order = await given({ paymentMethod: 'CARD', paymentStatus: 'PAID', payments });
  await open(page, order);
  await button(page, 'Cancel order').click();
  await expect(cancelling(page)).toContainText('The customer has paid. The owner gives the money back.');
  await cancelling(page).getByRole('button', { name: 'Keep it' }).click();

  const asOwner = await browser.newPage({ storageState: stateOf('owner') });
  await open(asOwner, order);
  const giveBack = asOwner.getByRole('button', { name: 'Mark as given back' });
  await expect(giveBack).toHaveCount(0);
  await button(asOwner, 'Cancel order').click();
  await expect(cancelling(asOwner)).toContainText('The customer has paid, so give the money back.');
  await cancel(asOwner).click();
  await expect(giveBack).toBeVisible();
  await asOwner.close();
});

test('all orders of one client, from one of them: page and tabs stay with this client, until "Show all"', async ({
  page,
}) => {
  const order = await given();
  const { customerId } = order;
  const isDone = { status: 'DELIVERED', deliveredAt: hours(-30), dueUntil: hours(-29) } as const;
  const old = await given({ customerId, ...isDone, contactName: 'Um Saeed' }); // the client keeps their name
  await open(page, order);
  const link = page.getByRole('link', { name: 'All orders of this client' });
  await link.click();
  const list = page.locator('.orders');
  await expect(page).toHaveURL(`/en/admin/orders?client=${customerId}`);
  await expect(list).toContainText('2 orders of \u2068Sara Ahmed');
  await expect(list.locator('tbody tr')).toHaveCount(2);
  await list.getByRole('link', { name: 'Done', exact: true }).click();
  await expect(list).toContainText('1 order of \u2068Sara Ahmed');
  await list.getByRole('link', { name: `Order ${old.number}` }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${old.number}\\?client=${customerId}&tab=done$`));
  await expect(page.locator('.details')).toContainText(/Delivered\s*yesterday|Delivered\s*\d/i); // and when
  await page.goto(`/en/admin/orders?client=${customerId}`);
  await list.getByRole('link', { name: 'Show all' }).click();
  await expect(page).toHaveURL('/en/admin/orders');
});

test('back from "On the way" asks for a time', async ({ page }) => {
  const order = await given({ status: 'OUT_FOR_DELIVERY', dueFrom: hours(-5), dueUntil: hours(-2) });
  await open(page, order);
  await expect(page.locator('.details').getByText('late', { exact: true })).toBeVisible();
  const question = page.getByRole('dialog', { name: 'Change status' });
  await button(page, 'Change status').click();
  await question.getByRole('radio', { name: 'Preparing' }).check();
  await expect(question.getByRole('combobox')).toHaveCount(2);
  await question.getByLabel('Note for the team').fill('Nobody was at home');
  await question.getByRole('button', { name: 'Change status' }).click();
  await expect(question).toHaveCount(0);
  const moved = await read(order);
  expect(moved.status).toBe('PREPARING');
  expect(moved.dueUntil.getTime()).toBeGreaterThan(Date.now());
  await expect(history(page)).toContainText('Nobody was at home');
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
  await question.getByRole('radio', { name: 'On the way' }).check();
  await expect(tell).toBeChecked();
  await question.getByRole('button', { name: 'Leave it' }).click();
  await button(page, 'Cancel order').click();
  await cancelling(page).getByRole('checkbox', { name: 'Tell the customer' }).uncheck();
  await cancel(page).click();
  await expect(cancelling(page)).toHaveCount(0);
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

test('what is late says so in the list and in the order, but not a pickup that waits for its customer', async ({
  page,
}) => {
  const branch = await db.branch.findFirstOrThrow({ orderBy: { position: 'asc' } });
  const pickup = { branchId: branch.id, emirate: null, area: null, addressLine: null, deliveryFeeFils: 0 };
  const isOver = { status: 'OUT_FOR_DELIVERY', dueFrom: hours(-1), dueUntil: new Date() } as const; // today at any hour
  for (const [order, marks] of [
    [await given(isOver), 1] as const,
    [await given({ ...isOver, ...pickup }), 0] as const,
  ]) {
    await open(page, order);
    await expect(page.locator('.details').getByText('late', { exact: true })).toHaveCount(marks);
    await page.goto(`/en/admin/orders?q=${order.number}`);
    const row = page.locator(`#order-${order.number}`);
    await expect(row).toBeVisible();
    await expect(row.getByText('late', { exact: true })).toHaveCount(marks);
  }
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

test('on a phone the order stands alone and begins at its top', async ({ page }) => {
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
});

test('beside the list the row one has pressed stays where it is, while an order opens, another one, and closes', async ({
  page,
}) => {
  const word = crypto.randomUUID().slice(0, 8);
  const orders = [];
  for (let n = 0; n < 24; n++) orders.push(await given({ contactName: `Sara ${word}`, dueFrom: hours(25 + n / 10) }));
  const [first, second] = [orders[10], orders[12]] as [Order, Order]; // from the middle: the page can move both ways
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/en/admin/orders?q=${word}`, { waitUntil: 'networkidle' });
    const press = async (number: number, name: string) => {
      const row = page.locator(`#order-${number}`);
      const top = async () => (await row.boundingBox())?.y ?? Number.NaN;
      const before = await top();
      await (name === 'Close' ? page.locator('.details') : row).getByRole('link', { name }).click();
      if (name === 'Close') await expect(page.locator('.details')).toHaveCount(0);
      else await expect(page.getByRole('heading', { name })).toBeInViewport();
      expect(Math.abs((await top()) - before), `${name} at ${width}`).toBeLessThan(2);
    };
    await page.locator(`#order-${first.number}`).scrollIntoViewIfNeeded();
    await press(first.number, `Order ${first.number}`);
    await press(second.number, `Order ${second.number}`);
    await press(second.number, 'Close');
  }
});

test('beside the list the cross and Escape take the order away, and one goes on in its row', async ({ page }) => {
  const order = await given();
  await page.setViewportSize({ width: 1280, height: 800 });
  const address = `/en/admin/orders?q=${order.number}&date=placed-7`;
  await page.goto(address, { waitUntil: 'networkidle' });
  const row = page.locator(`#order-${order.number}`);
  const details = page.locator('.details');
  const openIt = async () => {
    await row.getByRole('link').click();
    await expect(details).toBeVisible();
  };
  const isClosed = async () => {
    await expect(details).toHaveCount(0);
    await expect(page).toHaveURL(`${address}#order-${order.number}`);
    await expect(row).toBeFocused();
  };
  await openIt();
  expect((await row.locator('.wrap-anywhere').boundingBox())?.height).toBeLessThan(30); // the name in one line
  await details.getByRole('link', { name: 'Close' }).click();
  await isClosed();
  await openIt();
  await page.keyboard.press('Escape');
  await isClosed();

  // Escape has something else to do first, or would throw away what was typed
  await openIt();
  const [question, note] = [page.getByRole('dialog'), page.getByLabel('Note for the team')];
  await button(page, 'Change status').click();
  await expect(question).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  await expect(details).toBeVisible();
  await note.fill('Call her first');
  await page.keyboard.press('Escape');
  await button(page, 'Edit details').focus();
  await page.keyboard.press('Escape');
  await page.getByLabel('Date').focus();
  await page.keyboard.press('Escape');
  await expect(note).toHaveValue('Call her first');
  await note.fill('');
  await page.getByLabel('Date').focus();
  await page.keyboard.press('Escape');
  await expect(details).toBeVisible();
  await note.focus();
  await page.keyboard.press('Escape');
  await isClosed();

  await openIt();
  await page.setViewportSize({ width: 1279, height: 800 }); // the order stands alone, the arrow leads back
  await expect(details.getByRole('link', { name: 'Close' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(details.getByRole('link', { name: 'Back' })).toBeVisible();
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
  for (const one of ['.header', '.sidebar']) await expect(page.locator(one)).toBeHidden();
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

test('in dark mode the slip and what to make are printed on white paper', async ({ page }) => {
  const { number } = await given();
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'dark');
    Object.assign(window, { print: () => {} }); // no window of the printer
  });
  await page.emulateMedia({ media: 'print' });
  for (const path of [`/en/admin/orders/${number}?print=1`, '/en/admin/orders/prepare']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    for (const one of ['html', 'body'])
      await expect(page.locator(one)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    for (const one of ['.header', '.sidebar']) await expect(page.locator(one)).toBeHidden();
  }
});
