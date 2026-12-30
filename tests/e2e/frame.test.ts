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

test('"Shop" leads to the chocolates, also when it is pressed again', async ({ page }) => {
  await page.goto('/en');
  const grid = page.locator('#all');
  await grid.evaluate((grid) => grid.style.setProperty('padding-bottom', '900px')); // longer than any screen
  for (const time of ['first', 'second']) {
    await scroll(page, 0);
    if (isPhone(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
    const frame = page.getByRole(isPhone(page) ? 'dialog' : 'banner');
    await frame.getByRole('link', { name: 'Shop' }).click();
    await expect.poll(() => grid.evaluate((grid) => grid.getBoundingClientRect().top), time).toBeLessThan(90);
    await expect(grid).toBeFocused(); // the keyboard and the screen reader go on there
  }
});

test('the Back button returns from the chocolates to where one was', async ({ page }) => {
  await page.goto('/en');
  if (isPhone(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
  const frame = page.getByRole(isPhone(page) ? 'dialog' : 'banner');
  await frame.getByRole('link', { name: 'Shop' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

for (const way of ['Back button', 'arrow'])
  test(`from a chocolate the ${way} returns to where one was among them`, async ({ page }) => {
    await page.goto('/en');
    if (isPhone(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
    const frame = page.getByRole(isPhone(page) ? 'dialog' : 'banner');
    await frame.getByRole('link', { name: 'Shop' }).click();
    await expect(page).toHaveURL(/#all$/);
    const place = () => page.evaluate(() => scrollY);
    await expect.poll(place).toBeGreaterThan(300);
    const before = (await place()) - 60;
    await page.evaluate((y) => scrollTo(0, y), before);
    await page.locator('#all').getByRole('link').first().click();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    if (way === 'arrow') await arrow(page).click();
    else await page.goBack();
    await expect(page).toHaveURL(/#all$/);
    await page.waitForTimeout(300); // the browser goes to the # by itself, and that is not it
    expect(await place()).toBe(before);
  });

test('whoever came with a link gets to all chocolates with the arrow, in both languages', async ({ page }) => {
  for (const [lang, name] of [
    ['en', 'Back'],
    ['ar', 'رجوع'],
  ] as const) {
    await page.goto(`/${lang}/shop/the-rose-box`);
    await page.getByRole('banner').getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(`/${lang}#all`);
  }
});

test('the first page has "Sign in" and the other language, all others have the arrow on a phone', async ({ page }) => {
  const header = page.getByRole('banner');
  const [signIn, language] = ['Sign in', 'عربي'].map((name) => header.getByRole('link', { name, exact: true }));
  if (!signIn || !language) throw new Error('not there');
  await page.goto('/en');
  await expect(arrow(page)).toBeHidden();
  await expect(signIn).toBeVisible();
  await expect(language).toBeVisible();
  await page.goto('/en/about');
  await expect(arrow(page)).toBeVisible({ visible: isPhone(page) });
  await expect(signIn).toBeVisible({ visible: !isPhone(page) });
  await expect(language).toBeVisible({ visible: !isPhone(page) });
  // Where one looks at a single thing, wide screens have it too
  for (const address of ['/en/shop/the-rose-box', '/en/cart']) {
    await page.goto(address);
    await expect(arrow(page)).toBeVisible();
  }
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
  await expect(page).toHaveURL(/\/en#all$/);
  await expect(menu).toBeHidden();
  await expect(page.locator('#all')).toBeFocused();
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
  await expect(page).toHaveURL(/\/en#all$/);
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
