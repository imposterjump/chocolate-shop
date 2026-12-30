import { expect, type Page, test } from '@playwright/test';
import { db } from './database';
import { kept } from './kept-cart';

// The first visit, and signing in with the sample customer. Google itself is never asked: the tests stop at its door

const slab = (page: Page) => page.locator('.slab');
const guest = (page: Page) => slab(page).getByRole('button', { name: /^(Continue as guest|المتابعة كضيف)$/ });
const omar = (page: Page) => slab(page).getByRole('button', { name: /Omar|عمر/ });
const entry = async (page: Page) => (await page.context().cookies()).find(({ name }) => name === 'entry');
test.afterAll(() => db.$disconnect());

test.describe('the first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('one tap as a guest, and the boxes are there without a new page', async ({ page }) => {
    await page.goto('/');
    await expect(slab(page).getByRole('heading')).toHaveText(/^(Welcome|أهلًا بك)$/);
    await expect(page.locator('.shelf')).toHaveCount(0);
    await page.evaluate(() => Object.assign(window, { isSame: true }));
    await guest(page).click();
    await expect(page.locator('.shelf .btn')).toBeVisible();
    await expect(guest(page)).toHaveCount(0);
    expect(await page.evaluate(() => 'isSame' in window)).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // it was on the button that is gone
    const days = ((await entry(page))?.expires ?? 0) / 86_400 - Date.now() / 86_400_000;
    expect(Math.round(days)).toBe(180);
    await page.reload();
    await expect(page.locator('.shelf .btn')).toBeVisible();
  });

  test('a link straight to a chocolate shows no welcome', async ({ page }) => {
    await page.goto('/en/shop/the-evening-box');
    await expect(page.locator('.bar').getByRole('button', { name: /Add to cart/ })).toBeVisible();
    await expect(guest(page)).toHaveCount(0);
  });

  test('from Instagram the guest comes first, and the link can be copied', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      userAgent: 'Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 360.0',
    });
    const page = await context.newPage();
    await page.goto('/en');
    await expect(slab(page).getByRole('button').first()).toHaveText('Continue as guest');
    await expect(slab(page)).toContainText('To sign in, open this page in Safari or Chrome.');
    await expect(omar(page)).toHaveCount(0);
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined })); // as over plain http
    await slab(page).getByRole('button', { name: 'Copy link' }).click();
    const address = slab(page).getByRole('textbox', { name: 'Copy link' });
    await expect(address).toHaveValue(`${baseURL}/en`);
    await expect(address).toBeFocused();
    await context.close();
  });
});

test.describe('without JavaScript', () => {
  test.use({ storageState: { cookies: [], origins: [] }, javaScriptEnabled: false });

  test('a guest comes in all the same', async ({ page }) => {
    await page.goto('/en');
    await guest(page).click();
    await expect(page.locator('.shelf .btn')).toBeVisible();
  });
});

test('signing in at the checkout loses nothing, and the shop knows the name', async ({ page, isMobile }) => {
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.goto('/en/checkout');
  await page.getByRole('textbox', { name: 'Area' }).fill('Al Safa');
  await page.getByRole('textbox', { name: 'Name' }).fill('Somebody');
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/en/sign-in?next=/checkout');
  await omar(page).click();
  await expect(page).toHaveURL('/en/checkout');
  await expect(page.getByRole('textbox', { name: 'Area' })).toHaveValue('Al Safa');
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Somebody');
  await expect(page.locator('.total')).toContainText('AED');
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);

  await page.goto('/en/about');
  if (isMobile) await page.locator('.menu-button').click();
  // On a phone it is called what one looks for
  const name = page
    .locator(isMobile ? '.menu' : 'header')
    .getByRole('link', { name: isMobile ? 'Your orders' : 'Omar' });
  await expect(name).toHaveAttribute('href', '/en/account');
  await page.goto('/en/sign-in?next=/cart'); // signed in already
  await expect(page).toHaveURL('/en/cart');
});

test('a guest goes on where they were, and never to another shop', async ({ page }) => {
  await page.goto('/en/sign-in?next=/cart');
  await guest(page).click();
  await expect(page).toHaveURL('/en/cart');
  await page.goto('/en/sign-in?next=//evil.example');
  await guest(page).click();
  await expect(page).toHaveURL('/en');
});

test('back from Google without signing in: the page says so calmly', async ({ page }) => {
  await page.goto('/en/sign-in?next=/track&error=access_denied');
  await expect(slab(page).getByRole('status').first()).toContainText('You are not signed in.');
  await guest(page).click();
  await expect(page).toHaveURL('/en/track');
});

test('back from Google on the landing page: a guest still gets to the boxes', async ({ page }) => {
  await page.context().clearCookies({ name: 'entry' });
  await page.goto('/en?error=access_denied');
  await expect(slab(page).getByRole('status').first()).toContainText('You are not signed in.');
  await guest(page).click();
  await expect(page).toHaveURL('/en');
  await expect(page.locator('.shelf .btn')).toBeVisible();
});

test('a guest on the way to an account is not asked to sign in for ever', async ({ page }) => {
  await page.goto('/en/account');
  await expect(page).toHaveURL('/en/sign-in?next=/account');
  await guest(page).click();
  await expect(page).toHaveURL('/en');
});

test('"Sign in" leads back to the page where it stood', async ({ page, isMobile }) => {
  await page.goto('/en/shop/the-rose-box');
  if (isMobile) await page.locator('.menu-button').click();
  await page
    .locator(isMobile ? '.menu' : 'header')
    .getByRole('link', { name: 'Sign in' })
    .click();
  await expect(page).toHaveURL('/en/sign-in?next=/shop/the-rose-box');
  await omar(page).click();
  await expect(page).toHaveURL('/en/shop/the-rose-box');
});

test('a network that says nothing: after 15 seconds the button can be pressed again', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en/sign-in');
  await page.route('**/api/auth/**', () => {}); // never answered
  await omar(page).click();
  await expect(omar(page)).toHaveAttribute('aria-busy');
  await page.clock.fastForward(16_000);
  await expect(slab(page).getByRole('alert')).toBeVisible();
  await expect(omar(page)).not.toHaveAttribute('aria-busy');
});

test('no answer: the button can be pressed again', async ({ page }) => {
  await page.goto('/en/sign-in');
  await page.route('**/api/auth/**', (route) => route.abort());
  await omar(page).click();
  await expect(slab(page).getByRole('alert')).toBeVisible();
  await expect(omar(page)).not.toHaveAttribute('aria-busy');
  await page.unroute('**/api/auth/**');
  await omar(page).click();
  await expect(page).toHaveURL('/en');
});
