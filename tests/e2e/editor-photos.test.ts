import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { UPLOAD_MAX_BYTES } from '../../src/lib/limits';
import { chocolate, db } from './database';
import { goTo, stateOf } from './team';

test.use({ storageState: stateOf('owner') });

const album = (page: Page) => page.getByRole('list', { name: 'Photos' });
const tiles = (page: Page) => album(page).locator('[aria-pressed]');
const add = (page: Page) => album(page).getByLabel('Add photos');
const bar = (page: Page) => page.locator('.bar');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 901;
async function save(page: Page) {
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(bar(page)).toBeEmpty();
}

/** One of the sample photos, without a background. */
const cutout = (name: string) => ({
  name: `${name}.webp`,
  mimeType: 'image/webp',
  buffer: readFileSync(`prisma/photos/${name}.webp`),
});
const picture = { create: { width: 600, height: 400, channels: 3 as const, background: '#8a5a3c' } };
const withBackground = async () => ({
  name: 'kitchen.jpg',
  mimeType: 'image/jpeg',
  buffer: await sharp(picture).jpeg().toBuffer(),
});

const made: string[] = [];
/** The editor of a new chocolate, with photos that have these words. Only their order counts, so they all look the same. */
async function open(page: Page, ...words: string[]) {
  const { id } = await chocolate();
  made.push(id);
  const photo = { isCutout: true, width: 1600, height: 1600, blurDataUrl: '', productId: id };
  await db.productImage.createMany({
    data: words.map((altEn, position) => ({ ...photo, altEn, position, key: `products/${randomUUID()}` })),
  });
  if (words.length > 0) await page.route('**/media/**', (route) => route.fulfill({ path: 'prisma/photos/rose.webp' }));
  await page.goto(`/en/admin/items/${id}`);
  await expect(tiles(page)).toHaveCount(words.length);
  await page.waitForLoadState('networkidle');
  return () => db.productImage.findMany({ where: { productId: id }, orderBy: { position: 'asc' } });
}
test.afterEach(async () => {
  const where = { in: made.splice(0) };
  await db.productImage.updateMany({ where: { productId: where }, data: { productId: null } }); // the clean-up takes them
  await db.product.deleteMany({ where: { id: where } });
});
test.afterAll(() => db.$disconnect());

test('five photos, one is replaced: the other four keep their place and their words', async ({ page }) => {
  test.slow(); // the server needs about a second for each
  const photos = await open(page);
  await add(page).setInputFiles(['rose', 'evening', 'garden', 'saffron', 'caramel'].map(cutout));
  await expect(tiles(page)).toHaveText(['Cover, no background', ...Array(4).fill('No background')], {
    timeout: 30_000,
  });
  await tiles(page).nth(3).click();
  await page.getByLabel('What the photo shows (English)').fill('Fifteen pieces with saffron');
  await save(page);
  const before = await photos();
  expect(before.map(({ altEn }) => altEn)).toEqual(['', '', '', 'Fifteen pieces with saffron', '']);

  await tiles(page).nth(2).click();
  const replace = page.locator('label', { hasText: 'Replace' });
  await expect(replace).toBeInViewport({ ratio: 1 });
  const isFree = await replace.evaluate((button) => {
    const { x, bottom } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x + 9, bottom - 3)); // and not behind the bar
  });
  expect(isFree).toBe(true);
  await page.getByLabel('Replace').setInputFiles(await withBackground());
  await expect(tiles(page).nth(2)).toHaveText('Has its own background', { timeout: 15_000 });
  await save(page);
  const after = await photos();
  expect(after[2]?.id).not.toBe(before[2]?.id);
  expect(after.toSpliced(2, 1)).toEqual(before.toSpliced(2, 1));
});

test('a file that cannot be used says why, and the others go on', async ({ page }) => {
  await open(page);
  await add(page).setInputFiles([
    { name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is no picture') },
    { name: 'poster.png', mimeType: 'image/png', buffer: Buffer.alloc(UPLOAD_MAX_BYTES + 1) },
    await withBackground(),
  ]);
  await expect(page.getByText(/notes\.jpg\W cannot be used\. JPEG, PNG and WebP work/)).toBeVisible();
  await expect(page.getByText(/poster\.png\W is larger than 12 MB\./)).toBeVisible();
  await expect(tiles(page)).toHaveText(['Cover, has its own background'], { timeout: 15_000 });
  await expect(page.getByText('Only chocolates whose cover has no background')).toBeVisible();
});

test('without a connection photos wait, and saving waits for them', async ({ page, context }) => {
  await open(page, 'A');
  let goOn = () => {};
  const isSeen = new Promise<void>((done) => {
    goOn = done;
  });
  await page.route('/api/uploads', async (route) => {
    await isSeen;
    await route.continue();
  });
  await add(page).setInputFiles(await withBackground());
  await expect(tiles(page).last()).toContainText('Uploading');
  await expect(bar(page).getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
  goOn();
  await expect(tiles(page).last()).toHaveText('Has its own background', { timeout: 15_000 });

  await context.setOffline(true);
  await add(page).setInputFiles([await withBackground(), cutout('rose')]);
  await expect(page.getByText('2 photos were not uploaded.')).toBeVisible();
  await context.setOffline(false);
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(tiles(page)).toHaveCount(4);
  await expect(tiles(page).nth(3)).toHaveText('No background', { timeout: 15_000 });
  await save(page);
});

test('a photo that came back after loading the page again is not mixed up with a new one', async ({ page }) => {
  const photos = await open(page);
  await add(page).setInputFiles(cutout('rose'));
  await expect(tiles(page)).toHaveText(['Cover, no background'], { timeout: 15_000 });
  page.once('dialog', (dialog) => dialog.accept()); // the question of the browser
  await page.reload();
  await expect(tiles(page)).toHaveCount(1);
  await add(page).setInputFiles(await withBackground());
  await expect(tiles(page)).toHaveText(['Cover, no background', 'Has its own background'], { timeout: 15_000 });
  await tiles(page).first().click();
  await expect(album(page).locator('[aria-pressed="true"]')).toHaveCount(1);
  await save(page);
  expect((await photos()).map(({ isCutout }) => isCutout)).toEqual([true, false]);
});

test('a photo that waited too long for "Save" is gone: it is said, and everything else stays', async ({ page }) => {
  const photos = await open(page, 'A');
  const [first] = await photos();
  await add(page).setInputFiles([cutout('rose'), await withBackground()]);
  await expect(tiles(page)).toHaveText(['Cover, no background', 'No background', 'Has its own background'], {
    timeout: 15_000,
  });
  await page.getByLabel('Name (English)').fill('Kept');
  // The timer takes what belongs to no chocolate after a day
  const address = await tiles(page).nth(1).locator('img').getAttribute('src');
  const key = address?.match(/products\/[^/]+/)?.[0] ?? '';
  await db.productImage.delete({ where: { key } });

  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('1 photo is not here any more.');
  await expect(tiles(page)).toHaveText(['Cover, no background', 'Has its own background']);
  await expect(page.getByLabel('Name (English)')).toHaveValue('Kept');
  await save(page);
  expect((await photos()).map(({ id, isCutout }) => [id === first?.id, isCutout])).toEqual([
    [true, true],
    [false, false],
  ]);
});

test('the page is read again while a photo is on its way: it still arrives', async ({ page }) => {
  await open(page, 'A');
  const { id, nameEn } = await chocolate();
  made.push(id);
  await page.getByRole('button', { name: 'Remove this chocolate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('link', { name: nameEn }).click();
  let answer = () => {};
  await page.route('/api/uploads', async (route) => {
    await new Promise<void>((done) => {
      answer = done;
    });
    await route.continue();
  });
  await page.getByLabel('Price', { exact: true }).fill('171');
  await add(page).setInputFiles(cutout('rose'));
  await expect(tiles(page)).toContainText(['Uploading']);
  const isRead = page.waitForResponse((response) => response.request().method() === 'POST' && response.ok());
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await isRead;
  await page.waitForTimeout(300);
  answer();
  await expect(tiles(page)).toHaveText(['Cover, no background'], { timeout: 15_000 });
});

test('"Back" while a photo is on its way: one is told that it is not kept', async ({ page }) => {
  await page.goto('/en/admin/items');
  await page.getByRole('link', { name: 'Add a chocolate' }).click();
  await page.route('/api/uploads', () => {}); // never answers
  await page.getByLabel('Name (English)').fill('On its way');
  await add(page).setInputFiles(cutout('rose'));
  await expect(tiles(page)).toContainText(['Uploading']);
  await page.goBack();
  await expect(page.locator('.toast')).toContainText(
    '“New chocolate” is not saved yet. Your changes wait there. A photo that was still on its way is not kept.',
  );
});

test('"Discard" also ends what is on its way, and a cover with a background says what that means', async ({ page }) => {
  await open(page, 'A', 'B');
  const hint = page.getByText('Only chocolates whose cover has no background');
  await expect(hint).toHaveCount(0);
  let answer = () => {};
  await page.route('/api/uploads', async (route) => {
    await new Promise<void>((done) => {
      answer = done;
    });
    await route.continue().catch(() => {}); // it was stopped meanwhile
  });
  const replace = async () => {
    await page.getByLabel('Replace').setInputFiles(await withBackground());
    await expect(tiles(page).first()).toContainText('Uploading');
  };
  await tiles(page).first().click();
  await replace();
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  answer();
  await page.waitForTimeout(500);
  await expect(page.locator('.toast')).toHaveCount(0); // a file on its way does not come back, so nobody promises it
  await expect(tiles(page).first()).toHaveText('Cover, no background');
  await expect(bar(page)).toBeEmpty();

  await tiles(page).first().click();
  await replace();
  await expect(tiles(page).first()).toBeFocused(); // "Replace" is off meanwhile
  answer();
  await expect(tiles(page).first()).toHaveText('Cover, has its own background', { timeout: 15_000 });
  await expect(hint).toBeVisible();
});

test('a photo that arrives leaves alone what was typed meanwhile', async ({ page }) => {
  await page.goto('/en/admin/items/new');
  await page.waitForLoadState('networkidle');
  let answer = () => {};
  await page.route('/api/uploads', async (route) => {
    await new Promise<void>((done) => {
      answer = done;
    });
    await route.continue();
  });
  const [name, address] = [page.getByLabel('Name (English)', { exact: true }), page.getByLabel('Web address')];
  await name.fill('Rose');
  await add(page).setInputFiles(cutout('rose'));
  await expect(tiles(page)).toContainText('Uploading');
  await name.fill('Rose Box');
  await address.fill('rose');
  answer();
  await expect(tiles(page)).toHaveText('Cover, no background', { timeout: 15_000 });
  await expect(address).toHaveValue('rose');
});

test('thirty photos are the most, also when a removed one could come back', async ({ page }) => {
  await open(page, ...Array.from({ length: 29 }, (_, i) => `${i}`));
  await page.route('/api/uploads', () => {}); // no answer is needed
  await add(page).setInputFiles([1, 2, 3].map(() => cutout('rose')));
  await expect(tiles(page)).toHaveCount(30);
  await expect(page.getByText('One chocolate can have 30 photos.')).toBeVisible();
  await expect(add(page)).toHaveCount(0);

  await tiles(page).first().click();
  await page.getByRole('region', { name: 'Photos' }).getByRole('button', { name: 'Remove' }).click();
  await expect(bar(page).getByRole('button', { name: 'Undo' })).toBeVisible();
  await add(page).setInputFiles(cutout('rose'));
  await expect(tiles(page)).toHaveCount(30);
  await expect(bar(page).getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('leaving while photos are on their way asks first, and then nothing is sent any more', async ({ page }) => {
  await open(page);
  let sent = 0;
  await page.route('/api/uploads', () => {
    sent++; // and no answer
  });
  await add(page).setInputFiles(await Promise.all([1, 2, 3].map(withBackground)));
  await expect.poll(() => sent).toBe(2);
  await goTo(page, 'Stock');
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL('/en/admin/stock');
  await page.waitForTimeout(300);
  expect(sent).toBe(2);
});

test('the buttons change the order, and a removed photo comes back to its place', async ({ page }) => {
  const photos = await open(page, 'A', 'B', 'C');
  const order = () => tiles(page).evaluateAll((all) => all.map((tile) => tile.querySelector('img')?.alt).join(''));
  const press = (name: string) => page.getByRole('region', { name: 'Photos' }).getByRole('button', { name }).click();
  await tiles(page).nth(1).click();
  await press('Move later');
  expect(await order()).toBe('ACB');
  await expect(tiles(page).nth(2)).toBeFocused(); // the last one has no "Move later"
  await press('Make it the cover');
  expect(await order()).toBe('BAC');
  await press('Remove');
  expect(await order()).toBe('AC');
  await tiles(page).first().click();
  await press('Move later');
  await bar(page).getByRole('button', { name: 'Undo' }).click();
  expect(await order()).toBe('BCA');
  await save(page);
  expect((await photos()).map(({ altEn }) => altEn)).toEqual(['B', 'C', 'A']);
});

test('a photo is held and moved to another place: a mouse takes it at once, a finger after a moment', async ({
  page,
}) => {
  await open(page, 'A', 'B', 'C', 'D');
  const order = () => tiles(page).evaluateAll((all) => all.map((tile) => tile.querySelector('img')?.alt).join(''));
  const middle = async (i: number) => {
    const box = await tiles(page).nth(i).boundingBox();
    return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
  };
  const [first, third] = [await middle(0), await middle(2)];
  if (isPhone(page)) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: { x: number; y: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const scrolled = () => page.evaluate(() => scrollY);
    // What Android does under a finger that rests. If nobody stops it, the finger is taken away from the page
    const opensMenu = () =>
      tiles(page)
        .first()
        .evaluate((tile) => tile.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
    const slide = async (rests: number, to: { x: number; y: number }) => {
      await touch('touchStart', first);
      await page.waitForTimeout(rests);
      if (rests > 0) expect(await opensMenu()).toBe(false);
      for (let i = 1; i <= 5; i++) {
        await touch('touchMove', { x: first.x + ((to.x - first.x) * i) / 5, y: first.y + ((to.y - first.y) * i) / 5 });
        await page.waitForTimeout(16);
      }
      await touch('touchEnd');
    };
    // Resting without moving is still a press
    await touch('touchStart', first);
    await page.waitForTimeout(450);
    await touch('touchEnd');
    await expect(tiles(page).first()).toHaveAttribute('aria-pressed', 'true');

    const before = await scrolled(); // its buttons came into view
    await slide(450, third);
    await expect.poll(order).toBe('BCAD');
    expect(await scrolled()).toBe(before);
    await slide(0, { x: first.x, y: first.y - 150 }); // it scrolls, as everywhere
    await expect.poll(scrolled).toBeGreaterThan(before + 50);
  } else {
    const pull = async (from: typeof first, to: typeof first) => {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      await page.mouse.up();
    };
    await pull(first, third);
    await expect.poll(order).toBe('BCAD');
    await pull(third, first); // and back
    await expect.poll(order).toBe('ABCD');
    await expect(bar(page)).toBeEmpty();
    await expect(album(page).locator('[aria-pressed="true"]')).toHaveCount(0); // letting go is no press
    await pull(first, third);
  }
  expect(await order()).toBe('BCAD');
  await expect(bar(page)).toContainText('1 unsaved change');
});
