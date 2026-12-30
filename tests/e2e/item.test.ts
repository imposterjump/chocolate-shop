import { expect, type Page, test } from '@playwright/test';
import { openSlowly } from './slow';
import { drag, swipe } from './swipe';

// Of the samples: the Rose Box costs 155 and has 3 photos. Of Raspberry and Rose, 140, only 3 are left. Of the Evening
// Box, 165, there are 60
const ROSE = '/en/shop/the-rose-box';
const RARE = '/en/shop/raspberry-and-rose';
const EVENING = '/en/shop/the-evening-box';
const add = (page: Page) => page.getByRole('button', { name: /^Add to cart/ });
const priceRow = (page: Page) => page.locator('.option').first();
const more = (page: Page) => page.getByRole('button', { name: 'One more' });
const photo = (page: Page, number: number) => page.getByRole('radio', { name: `Photo ${number} of 3` });
const onStage = (page: Page) => page.locator('[data-turn]:not([hidden])');

test('a box has one price, and the button says what everything costs', async ({ page }) => {
  await page.goto(ROSE);
  await expect(page).toHaveTitle('The Rose Box · LAYL');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Raspberry, rose/);
  await expect(priceRow(page)).toMatchAriaSnapshot('- text: A box of 15 pieces AED 155');
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 155');
  await more(page).click();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 310');
});

test('what was typed and ticked before the page had started counts', async ({ page }) => {
  const start = await openSlowly(page, EVENING);
  await page.locator('details summary').click();
  await page.getByLabel('A name on a chocolate plaque').fill('Sara');
  await page.getByRole('checkbox', { name: /^Gift ribbon/ }).check();
  await start();
  await expect(page.locator('.plaque')).toHaveText('Sara');
  await expect(page.getByRole('checkbox', { name: /^Gift ribbon/ })).toBeChecked();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 175');
});

test('something ticked early takes nothing away from what waits in this tab', async ({ page }) => {
  await page.goto(EVENING);
  await page.locator('details summary').click();
  await page.getByLabel('A name on a chocolate plaque').fill('Lina');
  await page.getByRole('checkbox', { name: /^Greeting card/ }).check();
  await page.getByRole('textbox', { name: 'What should the card say?' }).fill('With love');
  await more(page).click();
  const start = await openSlowly(page, EVENING); // a new document, as in the other language. It knows nothing yet
  await page.locator('details summary').click();
  await page.getByRole('checkbox', { name: /^Gift ribbon/ }).check();
  await page.getByRole('checkbox', { name: /^Greeting card/ }).check();
  await start();
  await expect(page.locator('.plaque')).toHaveText('Lina');
  await expect(page.getByRole('checkbox', { name: /^Gift ribbon/ })).toBeChecked();
  await expect(page.getByRole('textbox', { name: 'What should the card say?' })).toHaveValue('With love');
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 366'); // twice 165, a ribbon and a card
});

test('an offer shows the old price too', async ({ page }) => {
  await page.goto('/en/shop/pistachio-and-orange-blossom');
  await expect(priceRow(page)).toMatchAriaSnapshot('- text: A box of 15 pieces AED 135 was AED 150');
});

test('nobody can choose more than there are, and hears why', async ({ page }) => {
  await page.goto(RARE);
  const said = page.locator('.bar').getByRole('status').first();
  await expect(priceRow(page)).toContainText('Only 3 boxes left');
  await more(page).click();
  await expect(said).toBeEmpty();
  await more(page).click();
  await expect(said).toHaveText('Only 3 boxes left');
  await more(page).press('Enter');
  await expect(more(page)).toBeFocused();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 420');
});

test('a tap beside the open menu closes it, and presses nothing', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 901, 'Wide screens have no menu');
  await page.goto(ROSE);
  const { x = 0, y = 0, width = 0, height = 0 } = (await add(page).boundingBox()) ?? {};
  const tap = () => page.mouse.click(x + width / 2, y + height / 2);
  const menu = page.getByRole('dialog', { name: 'Navigation' });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(menu).toBeVisible();
  await tap();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(ROSE);
  await tap();
  await expect(page).toHaveURL('/en/cart');
});

/** As if somebody had pressed the plus so often already and come back to this page. */
const chosen = (page: Page, slug: string, quantity: number) =>
  page.addInitScript(([key, choice]) => sessionStorage.setItem(key, choice), [
    `choice ${slug}`,
    JSON.stringify({ quantity }),
  ] as const);

test('nobody can order more than 50 of one kind, even if there are more', async ({ page }) => {
  await chosen(page, 'the-evening-box', 48);
  await page.goto('/en/shop/the-evening-box');
  await expect(page.locator('.panel output')).toHaveText('48'); // now the page listens
  for (let i = 48; i < 50; i++) await more(page).click();
  await expect(page.getByText('Up to 50 at a time.')).toBeInViewport({ ratio: 1 });
  await more(page).press('Enter');
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 8,250');
});

for (const [lang, slug, plus, there, why, hours] of [
  ['ar', 'the-rose-box', 'أكثر بواحدة', 14, 'بقيت 14 علبة فقط', 'يحتاج التوصيل إلى 24 ساعة على الأقل.'],
  ['en', 'pistachio-and-orange-blossom', 'One more', 30, 'Only 30 boxes left', 'Delivery takes at least 24 hours.'],
] as const)
  test(`at the limit nothing moves under the thumb, and the reason covers no line, ${lang}`, async ({ page }) => {
    await chosen(page, slug, there - 2);
    await page.goto(`/${lang}/shop/${slug}`);
    const more = page.getByRole('button', { name: plus });
    await expect(page.locator('.panel output')).toHaveText(`${there - 2}`);
    const before = await more.boundingBox();
    // At this very place, like a thumb. The tool would scroll first, because the browser keeps the room of the bar free
    for (let n = 0; n < 2; n++) await page.mouse.click((before?.x ?? 0) + 22, (before?.y ?? 0) + 22);
    const reason = page.getByText(why);
    await expect(reason).toBeInViewport({ ratio: 1 });
    expect(await more.boundingBox()).toEqual(before);

    // A small window has no room to spare. At the end of the page nothing may stay covered
    await page.setViewportSize({ width: 360, height: 500 });
    await page.locator('.panel').evaluate((slab) => slab.scrollIntoView({ block: 'end' }));
    const line = await page.getByText(hours).boundingBox();
    expect((line?.y ?? 0) + (line?.height ?? 0)).toBeLessThanOrEqual((await reason.boundingBox())?.y ?? 0);
  });

test('name, price, the 24 hours and the button are seen before anything is scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 600 });
  for (const [address, hours] of [
    [RARE, 'Delivery takes at least 24 hours.'],
    ['/ar/shop/raspberry-and-rose', 'يحتاج التوصيل إلى 24 ساعة على الأقل.'],
  ] as const) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
    const bar = await page.locator('.bar').boundingBox();
    const last = await page.getByText(hours).boundingBox();
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(600);
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
  }
});

test('as a gift: a name, a ribbon and a card, and the button knows the price', async ({ page }) => {
  await page.goto(EVENING);
  const gift = page.locator('details');
  await expect(gift).toContainText('A name in chocolate · Gift ribbon · Greeting card');
  await gift.locator('summary').click();
  const name = page.getByLabel('A name on a chocolate plaque');
  await name.pressSequentially('Sara  &\u{1F319} Omar #1');
  await expect(name).toHaveValue('Sara & Omar 1');
  await expect(page.locator('.plaque')).toHaveText('Sara & Omar 1');
  await page.getByRole('checkbox', { name: /^Gift ribbon/ }).check();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 175');
  const words = page.getByRole('textbox', { name: 'What should the card say?' });
  await expect(words).toBeHidden();
  await page.getByRole('checkbox', { name: /^Greeting card/ }).check();
  await words.fill('Happy birthday!');
  await more(page).click();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 366'); // twice 165 + 10 + 8
  await page.getByRole('checkbox', { name: /^Greeting card/ }).uncheck();
  await expect(words).toBeHidden();
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 350');
});

test('at most twenty letters fit on the plaque, Arabic ones with their vowel marks', async ({ page }) => {
  await page.goto('/ar/shop/the-evening-box');
  await page.locator('summary').click();
  const name = page.getByLabel('اسم على لوح صغير من الشوكولاتة');
  await name.fill('مُحَمَّدٌ'.repeat(6)); // 24 letters
  await expect(name).toHaveValue('مُحَمَّدٌ'.repeat(5));
  await name.fill('سارة\n\tوعمر');
  await expect(page.locator('.plaque')).toHaveText('سارة وعمر');
});

test('a keyboard that puts a word together first is not disturbed', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only here a test can type like that');
  await page.goto(EVENING);
  await page.waitForLoadState('networkidle');
  await page.locator('summary').click();
  const name = page.getByLabel('A name on a chocolate plaque');
  await name.click();
  const keyboard = await page.context().newCDPSession(page);
  await keyboard.send('Input.imeSetComposition', { text: 'Sa#', selectionStart: 3, selectionEnd: 3 });
  await expect(page.locator('.plaque')).toHaveText('Sa');
  await expect(name).toHaveValue('Sa#'); // the word is not finished
  await keyboard.send('Input.insertText', { text: 'Sara#' });
  await name.press('!');
  await expect(name).toHaveValue('Sara!');
});

test('while one types on a phone, field and plaque are both above the keyboard', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only with a keyboard on the screen');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 664 });
    await page.goto(EVENING);
    await page.locator('summary').click();
    const name = page.getByLabel('A name on a chocolate plaque');
    await name.click();
    await page.setViewportSize({ width, height: 664 - 290 }); // what is left above the keyboard
    await name.evaluate((field) => field.scrollIntoView({ block: 'center' })); // as phones do it
    await expect(name).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.plaque')).toBeInViewport({ ratio: 1 });
  }
});

test('"Done" on the keyboard closes it and puts nothing into the cart', async ({ page }) => {
  await page.goto(EVENING);
  await page.locator('summary').click();
  const name = page.getByLabel('A name on a chocolate plaque');
  await name.fill('Sara ');
  await page.evaluate(() => addEventListener('submit', () => document.body.setAttribute('data-sent', '')));
  await name.press('Enter');
  await expect(name).not.toBeFocused();
  await expect(name).toHaveValue('Sara');
  await expect(page.locator('body')).not.toHaveAttribute('data-sent');
});

test('what was chosen is still there in the other language', async ({ page }) => {
  await page.goto(EVENING);
  await page.locator('summary').click();
  await page.getByLabel('A name on a chocolate plaque').fill('سارة');
  await page.getByRole('checkbox', { name: /^Gift ribbon/ }).check();
  await more(page).click();
  await page.goto('/ar/shop/the-evening-box');
  await expect(page.locator('.plaque')).toHaveText('سارة');
  await expect(page.locator('.plaque')).toBeVisible(); // open, because something is chosen
  await expect(page.getByRole('checkbox', { name: /^شريط هدية/ })).toBeChecked();
  await expect(page.getByRole('button', { name: /^أضف إلى السلة/ })).toHaveAccessibleName('أضف إلى السلة 350 درهم');
  await page.goto(ROSE);
  await expect(add(page)).toHaveAccessibleName('Add to cart AED 155'); // every box has its own
});

test('it says what is in it and how long it keeps', async ({ page }) => {
  await page.goto(EVENING);
  await expect(page.locator('.panel')).toContainText('Contains milk, soy and nuts. Best within 3 weeks');
  await expect(page.locator('.panel')).toContainText(/The earliest is (tomorrow|on \w+,\s\d+\s\w+) between/);
});

test('the photos change with the small pictures and the arrow keys, and the last choice counts', async ({ page }) => {
  await page.goto(ROSE);
  const third = await page.locator('[data-turn]').nth(2).getAttribute('data-turn');
  await page.locator('.shots label').nth(1).click();
  await page.locator('.shots label').nth(2).click(); // the second is still on its way
  await expect(photo(page, 3)).toBeChecked();
  await expect(onStage(page)).toHaveAttribute('data-turn', third ?? '', { timeout: 8000 });

  await photo(page, 3).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(photo(page, 2)).toBeChecked();
  await expect(onStage(page)).not.toHaveAttribute('data-turn', third ?? '');
});

test('a swipe shows the next photo, and stops at the last one', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'Only with fingers, and only Edge can be given some');
  await page.goto(ROSE);
  for (const number of [2, 3, 3]) {
    await swipe(page, 300, 120);
    await expect(photo(page, number)).toBeChecked();
  }
  await swipe(page, 120, 300);
  await expect(photo(page, 2)).toBeChecked();
});

test('a finger on the small pictures scrolls the page like everywhere else', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(!isMobile || browserName !== 'chromium', 'Only with fingers, and only Edge can be given some');
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto(ROSE);
  const small = await page.locator('.shots').boundingBox();
  await drag(page, { x: 180, y: (small?.y ?? 0) + 30 }, { x: 180, y: (small?.y ?? 0) - 70 });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
});

test('after Back from another page the marked picture is the one on the stage', async ({ page }) => {
  await page.goto(ROSE);
  await page.locator('.shots label').nth(2).click();
  await expect(photo(page, 3)).toBeChecked();
  await page.goto('about:blank');
  await page.goBack();
  await expect(photo(page, 1)).toBeChecked();
});

test('an address that does not exist is answered with 404, a broken one with 400', async ({ page }) => {
  expect((await page.goto('/en/shop/nothing'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This chocolate is no longer in the shop');
  await expect(page).toHaveTitle('This chocolate is no longer in the shop · LAYL');
  await expect(page.locator('.tile')).toHaveCount(6); // the others
  for (const broken of ['/en/shop/%00', '/en/shop/%00.x', '/en/shop/%ff', '/ar/50%']) {
    expect((await page.request.get(broken)).status()).toBe(400);
  }
  expect((await page.request.get('/en?utm=50%off')).status()).toBe(200); // links from an advertisement look like this
});

/** From the landing page to the first box. Gives what the browser moved meanwhile. */
async function open(page: Page) {
  await page.goto('/en');
  await page.evaluate(() => {
    const names = new Set<string>();
    Object.assign(window, { names });
    const look = () => {
      for (const { effect } of document.getAnimations()) {
        const part = effect instanceof KeyframeEffect ? effect.pseudoElement : null;
        if (part?.startsWith('::view-transition-group')) names.add(part);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole('link', { name: 'See it' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Evening Box' })).toBeFocused();
  return () => page.evaluate(() => [...(window as unknown as { names: Set<string> }).names]);
}

const BOX = '::view-transition-group(piece-the-evening-box)';

test('from the landing page the box travels to its own page, and its name gets the focus', async ({ page }) => {
  await expect.poll(await open(page)).toContain(BOX); // the focus is there a moment earlier
});

test('it does not travel when the movement is stopped', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('movement', 'off'));
  const moved = await open(page);
  await page.waitForTimeout(500);
  expect(await moved()).not.toContain(BOX);
});

test('a link leads to the title of the page, "Back" to the place one came from', async ({ page }) => {
  await page.goto('/en');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).not.toBeFocused(); // nobody pressed a link yet
  const tiles = page.locator('.tile').getByRole('link');
  const place = () => page.evaluate(() => scrollY);
  await tiles.last().scrollIntoViewIfNeeded();
  const before = await place();
  expect(before).toBeGreaterThan(100);
  await tiles.last().click();
  await expect(title).toBeFocused();
  expect(await place()).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/en$/);
  await expect.poll(place).toBe(before);
  await expect(title).not.toBeFocused();
  await tiles.first().click();
  await expect(title).toBeFocused();
  await page.getByRole('banner').getByRole('link', { name: /^LAYL/ }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(title).toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('one sees what it is and what it costs', async ({ page }) => {
    await page.goto(ROSE);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Rose Box');
    await expect(onStage(page).getByRole('img')).toBeVisible();
    await expect(priceRow(page)).toContainText('AED 155');
  });
});
