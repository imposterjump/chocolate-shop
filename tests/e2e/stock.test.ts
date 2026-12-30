import { expect, type Page, type Route, test } from '@playwright/test';
import { chocolate, db } from './database';
import { goSilent, waitInVain } from './silence';
import { watch, weakSignal } from './slow';
import { account, anotherAddress, goTo, stateOf } from './team';

test.use({ storageState: stateOf('staff') }); // the stock belongs to the whole team

const bar = (page: Page) => page.locator('.bar');
const save = (page: Page) => bar(page).getByRole('button', { name: 'Save' }).click();
const says = (page: Page, text: string) => expect(page.locator('.toast')).toContainText(text);

const made: string[] = [];
/** The stock page, with chocolates that nobody else has. */
async function open(page: Page, ...stock: number[]) {
  const items = await Promise.all(stock.map((count) => chocolate({ stock: count })));
  made.push(...items.map(({ id }) => id));
  await page.goto('/en/admin/stock');
  return items.map(({ id, nameEn }) => {
    const row = page.getByRole('group', { name: nameEn });
    return {
      name: nameEn,
      field: row.getByRole('textbox'),
      less: row.getByRole('button', { name: 'One less' }),
      more: row.getByRole('button', { name: 'One more' }),
      now: async () => (await db.product.findUniqueOrThrow({ where: { id } })).stock,
      set: (data: { stock?: number; archivedAt?: Date }) => db.product.update({ where: { id }, data }),
    };
  });
}
type Row = Awaited<ReturnType<typeof open>>[number];
test.afterEach(async () => {
  await db.product.deleteMany({ where: { id: { in: made.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

test('several numbers are changed, and one "Save" is enough', async ({ page }) => {
  const [rose, evening, garden] = (await open(page, 14, 1, 7)) as [Row, Row, Row];
  await rose.more.click();
  await rose.more.click();
  await evening.less.click();
  await expect(evening.less).toHaveAttribute('aria-disabled', 'true'); // there is nothing below 0
  await garden.field.fill('٢٥'); // with Arabic digits
  await expect(bar(page)).toContainText('3 unsaved changes');
  await garden.field.fill('7');
  await expect(bar(page)).toContainText('2 unsaved changes');
  await save(page);
  await says(page, 'Saved');
  await expect(bar(page)).toBeEmpty();
  expect([await rose.now(), await evening.now(), await garden.now()]).toEqual([16, 0, 7]);
  await expect(page.getByRole('listitem').filter({ hasText: evening.name })).toContainText('not in the shop');
  await expect(page.getByRole('listitem').filter({ hasText: 'Low' })).not.toHaveCount(0);
});

test('a sign-in that has ended meanwhile: they are told, and what they typed stays', async ({ page }) => {
  const me = await account(`ends-${test.info().project.name}`, 'staff');
  await page.context().clearCookies();
  const headers = { origin: new URL(process.env.APP_URL ?? 'http://localhost:3000').origin, ...anotherAddress() };
  expect((await page.request.post('/api/auth/sign-in/email', { data: me, headers })).ok()).toBe(true);
  const [rose] = (await open(page, 14)) as [Row];
  await rose.field.fill('20');
  await page.waitForLoadState('networkidle'); // the page asks for its numbers once more while it opens
  await db.session.deleteMany({ where: { user: { email: me.email } } }); // the owner gave them another role
  await save(page);
  await expect(bar(page)).toContainText('You are signed out');
  await expect(bar(page)).toContainText('Sign in, then go on here.');
  await expect(rose.field).toHaveValue('20');
  await expect(page).toHaveURL('/en/admin/stock');
  expect(await rose.now()).toBe(14);
  await db.user.delete({ where: { email: me.email } });
});

test('nothing moves under the thumb: not the page, not the row', async ({ page }) => {
  await page.goto('/en/admin/stock');
  await page.getByRole('button', { name: 'One more' }).first().click(); // now the bar is there
  const edge = (await bar(page).boundingBox())?.y ?? 0;
  // All at one moment, and a locator needs two: other tests add chocolates at the end of the list and take them away again
  const where = () =>
    page.evaluate(() => {
      const more = document.querySelectorAll('.stock button:last-of-type');
      return [...more].map((one) => one.getBoundingClientRect().toJSON() as DOMRect);
    });
  const seen = (await where()).filter(({ bottom }) => bottom <= edge);
  expect(seen.length).toBeGreaterThan(2);
  for (const { x, y } of seen) {
    await page.mouse.click(x + 20, y + 20); // click() of the button would scroll by itself
    expect((await where()).slice(0, seen.length)).toEqual(seen);
  }
});

for (const language of ['en', 'ar']) {
  test(`the room for the bar is as high as the bar with everything in it (${language})`, async ({ page }) => {
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 600 });
      await page.goto(`/${language}/admin/stock`);
      const free = await bar(page).boundingBox();
      expect(free && Math.round(free.y + free.height)).toBe(600);
      await page.locator('.stock > li').first().getByRole('button').last().click();
      await expect(bar(page).getByRole('button')).toHaveCount(2);
      const full = await bar(page).boundingBox();
      expect(full?.y).toBeGreaterThanOrEqual((free?.y ?? 0) - 1);
      page.once('dialog', (dialog) => dialog.accept()); // leaving with a change
    }
  });
}

test('nothing is seen of the bar until something changes, and a quick second tap never meets it', async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 480 }); // so that every page is longer
  const [rose] = (await open(page, 10)) as [Row];
  await page.waitForLoadState('networkidle');
  await expect(bar(page)).toBeHidden();
  // The "+" lies exactly where "Save" will be
  await rose.more.evaluate((one) => scrollBy(0, one.getBoundingClientRect().bottom - innerHeight + 10));
  const place = await rose.more.boundingBox();
  const tap = () => page.mouse.click((place?.x ?? 0) + 20, (place?.y ?? 0) + 20);
  await tap();
  await tap();
  await expect(rose.field).toHaveValue('12');
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toContainText('1 unsaved change');
  expect(await rose.now()).toBe(10);

  // Twice on "Discard": the message stands in its place at once, but not with "Undo", and the page below it gets nothing
  const discard = await bar(page).getByRole('button', { name: 'Discard' }).boundingBox();
  const [x, y] = [(discard?.x ?? 0) + (discard?.width ?? 0) / 2, (discard?.y ?? 0) + (discard?.height ?? 0) / 2];
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await expect(page.locator('.toast')).toContainText('Changes discarded');
  await expect(bar(page)).toBeHidden();
  await expect(rose.field).toHaveValue('10');
});

test('what was sold while somebody typed is told beside the number', async ({ page }) => {
  const [rose] = (await open(page, 10)) as [Row];
  await rose.field.fill('30');
  await rose.set({ stock: 8 });
  await save(page);
  await says(page, 'Some numbers changed meanwhile');
  await expect(rose.field).toHaveValue('28');
  await expect(rose.field).toHaveAccessibleDescription('2 were sold meanwhile. Now 28.');
  expect(await rose.now()).toBe(28);
});

test('"Discard" can be undone, and what was sold in between stays sold', async ({ page }) => {
  const [rose] = (await open(page, 10)) as [Row];
  await rose.field.fill('30');
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(rose.field).toHaveValue('10');
  await rose.set({ stock: 8 });
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect(rose.field).toHaveValue('30');
  await save(page);
  await says(page, 'Some numbers changed meanwhile');
  expect(await rose.now()).toBe(28);
});

test.describe('from page to page', () => {
  test.use({ storageState: stateOf('owner') });

  test('whoever goes back without saving is told, and what is over is not said on the next page', async ({ page }) => {
    await page.goto('/en/admin/items');
    const more = page.getByRole('button', { name: 'One more' }).first();
    await goTo(page, 'Stock');
    await more.click();
    await page.goBack();
    await expect(page).toHaveURL('/en/admin/items');
    await says(page, 'The numbers in Stock were not saved.');

    await goTo(page, 'Stock');
    await more.click();
    await bar(page).getByRole('button', { name: 'Discard' }).click();
    await says(page, 'Changes discarded.');
    await goTo(page, 'Chocolates');
    await expect(page).toHaveURL('/en/admin/items');
    await expect(page.locator('.toast')).toHaveCount(0);
  });
});

test('what is no number is refused beside its field', async ({ page }) => {
  const [rose, evening] = (await open(page, 10, 5)) as [Row, Row];
  await evening.field.fill('6');
  await rose.field.fill('many');
  await save(page);
  await expect(rose.field).toBeFocused();
  await expect(rose.field).toHaveAccessibleDescription('A whole number from 0 to 9,999.');
  expect(await evening.now()).toBe(5); // all of them or none
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(rose.field).toHaveValue('10');
  await expect(bar(page)).toBeEmpty();
});

test('the answer is lost on its way: pressed again, nothing is counted twice', async ({ page, context }) => {
  const [rose] = (await open(page, 10)) as [Row];
  let isLost = true;
  await page.route('**/admin/stock', async (route) => {
    if (route.request().method() !== 'POST' || !isLost) return route.continue();
    await route.fetch(); // it arrives there
    await route.abort();
  });
  await rose.field.fill('30');
  await expect(page.getByRole('listitem').filter({ hasText: rose.name })).toContainText('was 10');
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came. Press Save again, nothing is saved twice.');
  await expect(rose.field).toHaveValue('30');
  await expect(rose.field).toHaveAttribute('readonly'); // the same is sent again, nothing else
  expect(await rose.now()).toBe(30);
  isLost = false;
  await rose.set({ stock: 10 }); // twenty were sold: as many as the page had shown

  const cookies = await context.cookies();
  await context.clearCookies(); // signed out in between: still the same save
  await save(page);
  await expect(bar(page)).toContainText('You are signed out');
  await expect(rose.field).toHaveAttribute('readonly');
  await context.addCookies(cookies);
  await save(page);
  await says(page, 'Some numbers changed meanwhile');
  await expect(rose.field).toHaveValue('10');
  expect(await rose.now()).toBe(10);
  await rose.more.click(); // and on it goes
  await save(page);
  await expect(bar(page)).toBeEmpty();
  expect(await rose.now()).toBe(11);
});

test.describe('"Back" and "Forward" while it is being saved', () => {
  test.use({ storageState: stateOf('owner') });
  /** The answer to the first save waits until it is let go. */
  async function saveAndLeave(page: Page, end: (route: Route) => Promise<void>) {
    const [{ name }] = (await open(page, 10)) as [Row];
    await page.goto('/en/admin/items');
    await goTo(page, 'Stock');
    const field = page.getByRole('group', { name }).getByRole('textbox');
    await field.fill('30');
    let letGo = () => {};
    const isOver = new Promise<void>((done) => {
      letGo = done;
    });
    let isFirst = true;
    await page.route('**/admin/stock', async (route) => {
      if (route.request().method() !== 'POST' || !isFirst) return route.continue();
      isFirst = false;
      await isOver;
      await end(route);
    });
    await save(page);
    await page.goBack();
    await expect(page).toHaveURL('/en/admin/items');
    const now = async () => (await db.product.findFirstOrThrow({ where: { nameEn: name } })).stock;
    return { field, now, letGo };
  }

  test('the answer comes: it counts once', async ({ page }) => {
    const { field, now, letGo } = await saveAndLeave(page, (route) => route.continue());
    await page.goForward();
    await expect(field).toHaveValue('30');
    await expect(field).toHaveAttribute('readonly');
    letGo();
    await says(page, 'Saved');
    await expect(bar(page)).toBeEmpty();
    await expect(field).toHaveValue('30');
    expect(await now()).toBe(30);
  });

  test('the answer is lost and the page cannot be read again: it counts once', async ({ page }) => {
    const { field, now, letGo } = await saveAndLeave(page, async (route) => {
      await route.fetch();
      await route.abort();
    });
    await page.route('/api/health', (route) => route.abort());
    letGo();
    await says(page, 'Open “Stock” again, it may not be saved.');
    expect(await now()).toBe(30);
    await page.goForward();
    await expect(field).toHaveValue('30');
    await expect(field).toHaveAttribute('readonly');
    await expect(bar(page)).toContainText('No clear answer came');
    await save(page);
    await expect(bar(page)).toBeEmpty();
    await expect(field).toHaveValue('30');
    expect(await now()).toBe(30);
  });

  test('it is refused: one is told, and what was typed waits there', async ({ page, context }) => {
    const { field, now, letGo } = await saveAndLeave(page, (route) => route.continue());
    const cookies = await context.cookies();
    await context.clearCookies();
    await page.route('**/admin/stock', async (route) => {
      const headers = { ...route.request().headers(), cookie: '' };
      return route.request().method() === 'POST' ? route.fallback({ headers }) : route.fallback();
    });
    letGo();
    await says(page, 'Open “Stock” again, it may not be saved.');
    expect(await now()).toBe(10);
    await context.addCookies(cookies);
    await page.goForward();
    await expect(field).toHaveValue('30');
    await page.unrouteAll();
    await save(page);
    await expect(bar(page)).toBeEmpty();
    expect(await now()).toBe(30);
  });
});

test('no answer, and then away and back: the same is still waiting', async ({ page }) => {
  const [rose] = (await open(page, 10)) as [Row];
  await page.route('**/admin/stock', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    await route.abort();
  });
  await rose.field.fill('30');
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came');
  await page.getByRole('link', { name: 'Home page' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL('/en/admin/orders');
  await page.unrouteAll();
  await page.goBack();
  await expect(rose.field).toHaveValue('30');
  await expect(bar(page)).toContainText('No clear answer came');
  await save(page);
  await expect(bar(page)).toBeEmpty();
  await expect(rose.field).toHaveValue('30');
  expect(await rose.now()).toBe(30);
});

test('it never arrived, and a sale makes the number right by chance: the difference is not lost', async ({ page }) => {
  const [rose] = (await open(page, 10)) as [Row];
  page.on('dialog', (dialog) => dialog.accept()); // the question of the browser before a reload
  await page.route('**/admin/stock', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );
  await rose.field.fill('9'); // one box broke
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came');
  await page.unrouteAll();
  await rose.set({ stock: 9 }); // and one was sold
  await page.reload();
  await expect(bar(page)).toContainText('No clear answer came');
  await expect(rose.field).toHaveAttribute('readonly');
  await save(page);
  await expect(bar(page)).toBeEmpty();
  await expect(rose.field).toHaveValue('8');
  expect(await rose.now()).toBe(8);
});

test('what was sent is forgotten after a day, before the shop forgets its key', async ({ page }) => {
  const [rose] = (await open(page, 10)) as [Row];
  page.on('dialog', (dialog) => dialog.accept());
  await page.route('**/admin/stock', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );
  await rose.field.fill('30');
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came');
  await page.evaluate(() => {
    const sent = JSON.parse(sessionStorage.getItem('sent stock') ?? '');
    sessionStorage.setItem('sent stock', JSON.stringify({ ...sent, at: sent.at - 25 * 60 * 60_000 }));
  });
  await page.reload();
  await expect(rose.field).toHaveValue('10');
  await expect(rose.field).not.toHaveAttribute('readonly');
  await expect(bar(page)).toBeEmpty();
});

test('no answer, and then "Discard": the page shows what the shop has', async ({ page }) => {
  const [rose] = (await open(page, 10)) as [Row];
  await page.route('**/admin/stock', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    await route.abort();
  });
  await rose.field.fill('30');
  await save(page);
  await expect(bar(page)).toContainText('No clear answer came');
  await rose.set({ stock: 28 }); // it had arrived, and two were sold

  const discard = bar(page).getByRole('button', { name: 'Discard' });
  await page.route('/api/health', (route) => route.abort());
  await discard.click();
  await page.waitForTimeout(300);
  await expect(rose.field).toHaveValue('30'); // still no connection: nothing is lost, and the old number does not appear
  await expect(rose.field).toHaveAttribute('readonly');

  await page.unroute('/api/health');
  await discard.click();
  await expect(bar(page)).toBeEmpty();
  await expect(rose.field).toHaveValue('28');
  await expect(rose.field).not.toHaveAttribute('readonly');
});

test('on a weak signal nobody can type over the old number after "Save"', async ({ page }) => {
  const [rose] = (await open(page, 14)) as [Row];
  await rose.field.fill('30');
  const seen = await watch(rose.field);
  await weakSignal(page);
  await save(page);
  await says(page, 'Saved');
  await expect(bar(page)).toBeEmpty();
  await rose.more.click(); // counted from what was saved
  await expect.poll(seen).toEqual(['30', '31']);
});

test('the line goes silent after "Saved": the buttons come back, and "Discard" shows what the shop has', async ({
  page,
}) => {
  const [rose] = (await open(page, 14)) as [Row];
  await page.waitForLoadState('networkidle');
  await page.clock.install();
  await rose.field.fill('30');
  const change = await weakSignal(page, 2000);
  await save(page);
  await expect(page.locator('.toast')).toContainText('Saved', { timeout: 15_000 }); // on such a line every byte takes its time
  const busy = bar(page).locator('[aria-busy]');
  await expect(busy).toBeVisible();
  await page.clock.fastForward(16_000);
  await expect(busy).toHaveCount(0);
  await expect(rose.field).toHaveAttribute('readonly'); // the page still knows only the old number
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(busy).toBeVisible(); // it asks the shop
  await change(-1);
  await expect(bar(page)).toBeEmpty();
  await rose.more.click();
  await expect(rose.field).toHaveValue('31');
});

test('a chocolate that was removed meanwhile is named, the others are saved', async ({ page }) => {
  const [rose, evening] = (await open(page, 10, 5)) as [Row, Row];
  await rose.field.fill('11');
  await evening.field.fill('6');
  await rose.set({ archivedAt: new Date() });
  await save(page);
  await says(page, `Removed meanwhile: ${rose.name}`);
  await expect(rose.field).toHaveCount(0);
  expect([await rose.now(), await evening.now()]).toEqual([10, 6]);
});

test('the save hangs: the page says so, and "Discard" does not wait for it', async ({ page }) => {
  await goSilent(page);
  const [rose] = (await open(page, 14)) as [Row];
  await rose.field.fill('30');
  await save(page);
  await waitInVain(page, async () => (await rose.now()) === 30);
  await rose.set({ stock: 28 }); // two are sold meanwhile
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(bar(page)).toBeEmpty();
  await expect(rose.field).toHaveValue('28');
  await rose.more.click();
  await save(page);
  await says(page, 'Saved');
  expect(await rose.now()).toBe(29);
});
