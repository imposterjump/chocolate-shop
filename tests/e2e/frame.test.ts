import { expect, type Page, test } from '@playwright/test';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 901;
const top = (page: Page) => page.locator('.header').evaluate((header) => header.getBoundingClientRect().bottom);
const arrow = (page: Page) => page.getByRole('banner').getByRole('link', { name: 'Back', exact: true });
const scroll = (page: Page, y: number) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);

test('on a phone the header leaves while reading on and returns with the first move up', async ({ page }) => {
  await page.goto('/en/style/stage');
  await expect(page.locator('canvas[data-painted]')).toHaveCount(1); // now everything on the page is ready
  await scroll(page, 200);
  if (!isPhone(page)) {
    await page.waitForTimeout(600);
    expect(await top(page)).toBeGreaterThan(40);
    return;
  }
  await expect.poll(() => top(page)).toBeLessThanOrEqual(0);
  await scroll(page, 199);
  await expect.poll(() => top(page)).toBeGreaterThan(40);
  // It stays while the keyboard is inside it
  await page.locator('.menu-button').focus();
  await page.keyboard.press('Tab');
  await scroll(page, 300);
  await page.waitForTimeout(600);
  expect(await top(page)).toBeGreaterThan(40);
  // And under the open menu, whose "Close" stands on its glass
  await page.locator('.menu-button').click();
  await expect(page.locator('.menu')).toBeVisible();
  await scroll(page, 0);
  await scroll(page, 260);
  await page.waitForTimeout(600);
  expect(await top(page)).toBeGreaterThan(40);
});

test('it is glass as soon as something passes underneath, and solid for whoever asks for less transparency', async ({
  page,
  context,
}) => {
  await page.goto('/en/style/stage');
  const header = page.locator('.header');
  await page.locator('main').evaluate((main) => main.style.setProperty('padding-bottom', '900px')); // to leave the stage
  await expect(header).toHaveCSS('backdrop-filter', 'none');
  await scroll(page, 60);
  await expect(header).toHaveCSS('backdrop-filter', /blur/);
  await expect(header).toHaveCSS('background-color', /0\.62\)$/);
  await scroll(page, 5000);
  await expect(header).toHaveCSS('background-color', /0\.94\)$/); // on paper

  const browser = await context.newCDPSession(page);
  const features = [{ name: 'prefers-reduced-transparency', value: 'reduce' }];
  await browser.send('Emulation.setEmulatedMedia', { features });
  for (const y of [5000, 60]) {
    await scroll(page, y);
    await expect(header).toHaveCSS('background-color', 'rgb(255, 250, 244)');
    await expect(header).toHaveCSS('backdrop-filter', 'none');
  }
});

/** Down the page and a little back up. On a phone the header leaves and returns with that, and the menu is in it. */
async function readTo(page: Page, y: number) {
  await scroll(page, y + 20);
  if (isPhone(page)) await expect.poll(() => top(page)).toBeLessThanOrEqual(0);
  await scroll(page, y);
  await expect.poll(() => page.locator('.header').evaluate((header) => header.getBoundingClientRect().top)).toBe(0);
}

/** "Shop" in the menu of the phone, or in the header of a wide screen. */
async function goShopping(page: Page) {
  if (isPhone(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
  const frame = page.getByRole(isPhone(page) ? 'dialog' : 'banner');
  await frame.getByRole('link', { name: 'Shop' }).click();
}

test('"Shop" leads to all chocolates, to their beginning when it is pressed there, and Back to where one was', async ({
  page,
}) => {
  await page.goto('/en', { waitUntil: 'networkidle' });
  const place = () => page.evaluate(() => scrollY);
  await readTo(page, 320);
  await goShopping(page);
  await expect(page).toHaveURL('/en/shop');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // the keyboard and the screen reader go on there
  expect(await place()).toBe(0);
  await page.goBack();
  await expect.poll(place).toBe(320);

  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 480 }); // more than fits, on every screen
  await page.goto('/en/shop', { waitUntil: 'networkidle' });
  await readTo(page, 240);
  await goShopping(page);
  await expect.poll(place).toBe(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // the same page, and it begins again
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeHidden();
});

for (const way of ['Back button', 'arrow'])
  test(`from a chocolate the ${way} returns to where one was among them`, async ({ page }) => {
    await page.goto('/en');
    await goShopping(page);
    await expect(page).toHaveURL('/en/shop');
    const place = () => page.evaluate(() => scrollY);
    const third = page.locator('.list').getByRole('link').nth(2);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await scroll(page, 150);
    const before = await place();
    expect(before).toBeGreaterThan(100);
    await third.click();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    if (way === 'arrow') await arrow(page).click();
    else await page.goBack();
    await expect(page).toHaveURL('/en/shop');
    await expect.poll(place).toBe(before);
  });

test('the arrow leads back to where one was, also when it is pressed while the page still glides in', async ({
  page,
}) => {
  await page.goto('/en/shop', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '::view-transition-group(*) { animation-duration: 3s !important }' });
  await scroll(page, 150);
  await page.locator('.list').getByRole('link').nth(2).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Our chocolates');
  await page.waitForTimeout(500);
  const box = await arrow(page).boundingBox();
  await page.mouse.click((box?.x ?? 0) + 20, (box?.y ?? 0) + 20); // click() would wait until nothing moves any more
  await expect(page).toHaveURL('/en/shop');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(150);
});

test('whoever came with a link gets to all chocolates with the arrow, from there to the first page, and never in a circle', async ({
  page,
}) => {
  for (const [lang, name] of [
    ['en', 'Back'],
    ['ar', 'رجوع'],
  ] as const) {
    const arrow = page.getByRole('banner').getByRole('link', { name, exact: true });
    for (const address of ['shop/the-rose-box', 'cart', 'shop']) {
      await page.goto(`/${lang}/${address}`);
      if (address !== 'shop') await arrow.click();
      await expect(page).toHaveURL(`/${lang}/shop`);
      await arrow.click();
      await expect(page).toHaveURL(`/${lang}`);
    }
  }
});

/** To all chocolates, back with the button of the browser, and then with the arrow. */
async function thereBackAndArrow(page: Page) {
  const rose = page.getByRole('heading', { level: 1, name: 'The Rose Box' });
  await expect(rose).toBeVisible();
  await goShopping(page);
  await expect(page).toHaveURL('/en/shop');
  await page.goBack();
  await expect(rose).toBeVisible();
  await arrow(page).click();
}

test('the arrow stays in the shop, also in a browser that cannot say what lies before', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'navigation'));
  await page.goto('data:text/html,A page of somebody else');
  await page.goto('/en/shop/the-rose-box');
  expect(await page.evaluate(() => 'navigation' in window)).toBe(false);
  await thereBackAndArrow(page);
  await expect(page).toHaveURL('/en/shop');

  // Two pages back at once: what was skipped is not taken for a page of the shop that lies before
  await page.goto('data:text/html,A page of somebody else');
  await page.goto('/en/shop');
  await page.getByRole('main').getByRole('link', { name: 'The Rose Box' }).click();
  await expect(page).toHaveURL('/en/shop/the-rose-box');
  await page.getByRole('banner').getByRole('link', { name: /^Cart/ }).click();
  await expect(page).toHaveURL('/en/cart');
  await page.evaluate(() => history.go(-2));
  await expect(page).toHaveURL('/en/shop');
  await arrow(page).click();
  await expect(page).toHaveURL('/en');
});

test('the arrow stays in the language that was chosen', async ({ page }) => {
  await page.goto('/ar/shop/the-rose-box');
  if (isPhone(page)) await page.locator('.menu-button').click();
  const frame = page.getByRole(isPhone(page) ? 'dialog' : 'banner');
  await frame.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL('/en/shop/the-rose-box');
  await thereBackAndArrow(page);
  await expect(page).toHaveURL('/en/shop');
});

test('the first page has "Sign in" and the other language, all others have the arrow', async ({ page }) => {
  const header = page.getByRole('banner');
  const [signIn, language] = ['Sign in', 'عربي'].map((name) => header.getByRole('link', { name, exact: true }));
  if (!signIn || !language) throw new Error('not there');
  await page.goto('/en');
  await expect(arrow(page)).toBeHidden();
  await expect(signIn).toBeVisible();
  await expect(language).toBeVisible();
  await page.goto('/en/about');
  await expect(arrow(page)).toBeVisible();
  await expect(signIn).toBeVisible({ visible: !isPhone(page) });
  await expect(language).toBeVisible({ visible: !isPhone(page) });
});

test('on wide screens the arrow stands beside the menu, which has the same place on every page', async ({ page }) => {
  test.skip(isPhone(page), 'a phone has the menu behind a button');
  for (const width of [901, 1280, 1440])
    for (const [lang, name, back] of [
      ['en', 'Shop', 'Back'],
      ['ar', 'تسوّق', 'رجوع'],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      const header = page.getByRole('banner');
      const place = async (name: string) => header.getByRole('link', { name, exact: true }).boundingBox();
      await page.goto(`/${lang}`);
      const menu = await place(name);
      for (const address of ['shop', 'shop/the-rose-box', 'cart', 'orders', 'about']) {
        await page.goto(`/${lang}/${address}`);
        expect((await place(name))?.x, `${address} at ${width}`).toBe(menu?.x);
        // In the margin, and never over the menu
        const arrow = await place(back);
        const [from, to] = [arrow?.x ?? 0, (arrow?.x ?? 0) + (arrow?.width ?? 0)];
        expect(to - from).toBeGreaterThanOrEqual(44);
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeLessThanOrEqual(width);
        if (lang === 'en') expect(to).toBeLessThanOrEqual((menu?.x ?? 0) + 0.1);
        else expect(from).toBeGreaterThanOrEqual((menu?.x ?? 0) + (menu?.width ?? 0) - 0.1);
      }
    }
});

test('while the menu is open, "Sign in" stands there once', async ({ page }) => {
  test.skip(!isPhone(page), 'wide screens have no such menu');
  await page.goto('/en');
  await page.locator('.menu-button').click();
  await expect(page.locator('.menu').getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(page.locator('.header .nav-link', { hasText: 'Sign in' })).toBeHidden();
});

test('whatever is pressed shows that its page is on the way, and the menu waits for it', async ({ page }) => {
  await page.goto('/en/no-such-page'); // the same frame as the page that comes
  let arrives = () => {};
  const answer = new Promise<void>((done) => {
    arrives = done;
  });
  await page.route(/_rsc=/, async (route) => {
    await answer;
    await route.continue();
  });
  const menu = page.getByRole('dialog', { name: 'Navigation' });
  if (isPhone(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
  const link = page.getByRole(isPhone(page) ? 'dialog' : 'banner').getByRole('link', { name: 'Shop' });
  await link.click();
  await expect(link.locator('.progress')).toBeVisible();
  arrives();
  await expect(page).toHaveURL('/en/shop');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/no-such-page$/);
  await expect(menu).toBeHidden(); // it does not come back
});

test('the language switch stays on the page, with its question mark', async ({ page }) => {
  await page.goto('/en/style/stage?ground=SAFFRON&paper=1');
  await page.getByRole('contentinfo').getByRole('link', { name: 'عربي' }).click();
  await expect(page).toHaveURL(/\/ar\/style\/stage\?ground=SAFFRON&paper=1$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('light at first, also on a dark device, then dark: at once and remembered, also for the bars of the browser', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/en/style/stage');
  const mode = page.locator('html');
  const bars = () =>
    page.locator('meta[name="theme-color"]').evaluateAll((all) => all.map((meta) => meta.getAttribute('content')));
  await expect(mode).toHaveAttribute('data-theme', 'light');
  expect(await bars()).toEqual(['#fffaf3']);
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('button', { name: 'Dark mode' }).click();
  await expect(mode).toHaveAttribute('data-theme', 'dark');
  for (const elsewhere of ['/ar/style/stage', '/en/admin/login', '/en/style/stage']) {
    await page.goto(elsewhere);
    await expect(mode).toHaveAttribute('data-theme', 'dark');
  }
  await expect.poll(bars).toEqual(['#050202']);
  await expect(footer.getByRole('button', { name: 'Light mode' })).toBeVisible();
  await expect(footer.getByRole('button', { name: 'Dark mode' })).toBeHidden();
});

test('the phone menu is a list that hangs from the header, and the page stays visible below', async ({ page }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en/style/stage');
  const slab = page.locator('.stage .slab h1');
  const button = page.getByRole('button', { name: 'Open navigation' });
  const menu = page.getByRole('dialog', { name: 'Navigation' });

  await button.click();
  await expect(menu.getByRole('link')).toHaveText([
    'Shop',
    'My orders',
    'About us',
    'Sign in',
    'WhatsApp',
    /^Call us/,
    'عربي',
  ]);
  await expect(slab).toBeVisible();
  // The keyboard goes round inside it
  for (let n = 0; n < 12; n++) {
    expect(await menu.evaluate((element) => element.contains(document.activeElement)), `${n} times Tab`).toBe(true);
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await menu.getByRole('button', { name: 'Close' }).click();
  await expect(menu).toBeHidden();

  await button.click();
  await menu.getByRole('link', { name: 'Shop' }).click();
  await expect(page).toHaveURL('/en/shop');
  await expect(menu).toBeHidden();

  await button.click();
  await expect(menu).toBeVisible();
  await page.locator('.header .wordmark').click(); // it stands above the menu and stays usable
  await expect(menu).toBeHidden();
});

test('each switch in the phone menu works at once, says how it is, and leaves the menu open', async ({ page }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en/style/stage');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const menu = page.getByRole('dialog', { name: 'Navigation' });
  const [dark, movement] = ['Dark mode', 'Movement'].map((name) => menu.getByRole('checkbox', { name }));
  if (!dark || !movement) throw new Error('not there');
  await expect(dark).not.toBeChecked();
  await expect(movement).toBeChecked();
  await menu.getByText('Dark mode').click(); // the whole row can be pressed
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(dark).toBeChecked();
  await movement.press('Space');
  await expect(page.locator('html')).toHaveClass(/still/);
  await expect(movement).not.toBeChecked();
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Start the movement' })).toBeVisible();
});

test('the phone menu leaves some of the page free at 360 x 600, and scrolls on a phone on its side', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  for (const lang of ['en', 'ar']) {
    await page.setViewportSize({ width: 360, height: 600 });
    await page.goto(`/${lang}/style/stage`);
    await page.locator('.menu-button').click();
    const rows = page.locator('.menu-list > *');
    await expect(rows).toHaveCount(8);
    const heights = await rows.evaluateAll((all) => all.map((row) => row.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(48);
    const list = page.locator('.menu-list');
    await expect.poll(async () => (await list.boundingBox())?.y).toBeGreaterThan(50); // it has slid down
    const { y = 0, height = 0 } = (await list.boundingBox()) ?? {};
    expect(y + height).toBeLessThan(540);
    await page.setViewportSize({ width: 664, height: 390 });
    await rows.last().scrollIntoViewIfNeeded();
    await expect(rows.last()).toBeInViewport({ ratio: 1 });
  }
});

test('in Safari a press gives no focus: no frame stays behind, and the header still leaves', async ({ page }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en/style/stage');
  await page.evaluate(() => addEventListener('mousedown', (event) => event.preventDefault(), true)); // imitated
  const frame = () => page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
  const menu = page.getByRole('dialog', { name: 'Navigation' });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(menu).toBeFocused();
  expect(await frame()).toBe('none');
  await menu.getByRole('button', { name: 'Close' }).click();
  await expect(menu).toBeHidden();
  expect(await frame()).toBe('none');
  await scroll(page, 200);
  await expect.poll(() => top(page)).toBeLessThanOrEqual(0);
});

test('a large phone that is turned while the menu is open shows the wide page', async ({ page }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en/style/stage');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
  await page.setViewportSize({ width: 932, height: 430 });
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeHidden();
  await expect(page.locator('.stage .slab h1')).toBeVisible();
});

test('the Back button of an Android phone closes the menu, not the page', async ({ page }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en/style/stage');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const menu = page.getByRole('dialog', { name: 'Navigation' });
  await expect(menu).toBeVisible();
  // The browser reports Back in the same way as Escape. The dialog hears the key by itself, here it must not
  await page.evaluate(() => addEventListener('keydown', (event) => event.stopImmediatePropagation(), true));
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/en\/style\/stage$/);
});

test('without a connection the menu stays closed and the page stays whole', async ({ page, context }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en/style/stage');
  const button = page.getByRole('button', { name: 'Open navigation' });
  const menu = page.getByRole('dialog', { name: 'Navigation' });
  await expect(page.locator('canvas[data-painted]')).toHaveCount(1);
  await context.setOffline(true);
  await button.click();
  await expect(page.getByRole('status').getByText('You are offline')).toBeVisible();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  await context.setOffline(false);
  await button.click();
  await expect(menu).toBeVisible();
});

test('a page from before an update: the part that is gone brings the newest page', async ({ page }) => {
  test.skip(!isPhone(page), 'Wide screens have no menu');
  await page.goto('/en', { waitUntil: 'networkidle' });
  let isOld = true;
  page.on('request', (request) => {
    if (request.isNavigationRequest()) isOld = false;
  });
  await page.route('**/_next/static/chunks/**', (route) => (isOld ? route.fulfill({ status: 404 }) : route.continue()));
  const button = page.getByRole('button', { name: 'Open navigation' });
  const renewed = page.waitForEvent('load');
  await button.click();
  await renewed;
  await page.waitForLoadState('networkidle'); // it listens
  await button.click();
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
});

test('the keyboard can skip the header', async ({ page }) => {
  await page.goto('/en');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to the content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.closest('header') === null)).toBe(true);
});
