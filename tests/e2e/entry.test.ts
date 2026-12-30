import { expect, type Page, test } from '@playwright/test';
import { db } from './database';
import { kept } from './kept-cart';

// Signing in with the sample customer, or going on as a guest. Google itself is never asked: the tests stop at its door

const slab = (page: Page) => page.locator('.slab');
const guest = (page: Page) => slab(page).getByRole('link', { name: 'Continue as guest' });
const omar = (page: Page) => slab(page).getByRole('button', { name: /Omar/ });
const signIn = (page: Page) => page.locator('.header').getByRole('link', { name: 'Sign in' });
test.afterAll(() => db.$disconnect());

test('nobody is asked who they are: the boxes are there at once, and "Sign in" stands at the top', async ({ page }) => {
  await page.goto('/en');
  await expect(page.locator('.shelf .btn')).toBeVisible();
  await expect(slab(page)).toHaveCount(1);
  await expect(guest(page).or(omar(page))).toHaveCount(0);
  await signIn(page).click();
  await expect(page).toHaveURL('/en/sign-in');
  await expect(slab(page).getByRole('heading')).toHaveText('Welcome');
  // Whoever comes here wants to sign in. The way on without it is a quiet line below
  await expect(omar(page)).toHaveAttribute('data-kind', 'main');
  await expect(slab(page).locator('.btn[data-kind=main]')).toHaveCount(1);
  await expect(guest(page)).toBeInViewport({ ratio: 1 });
  await expect(guest(page)).not.toHaveClass(/btn/);
  expect((await guest(page).boundingBox())?.y).toBeGreaterThan((await omar(page).boundingBox())?.y ?? 0);
  await omar(page).click();
  await expect(page).toHaveURL('/en');
  await expect(page.locator('.shelf .btn')).toBeVisible();
});

test('from Instagram the guest comes first, and the link can be copied', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    userAgent: 'Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 360.0',
  });
  const page = await context.newPage();
  await page.goto('/en/sign-in');
  await expect(slab(page).locator('.btn[data-kind=main]')).toHaveText('Continue as guest');
  await expect(slab(page)).toContainText('To sign in, open this page in Safari or Chrome.');
  await expect(omar(page)).toHaveCount(0);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined })); // as over plain http
  await slab(page).getByRole('button', { name: 'Copy link' }).click();
  const address = slab(page).getByRole('textbox', { name: 'Copy link' });
  await expect(address).toHaveValue(`${baseURL}/en`);
  await expect(address).toBeFocused();
  await context.close();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a guest goes on all the same', async ({ page }) => {
    await page.goto('/en/sign-in?next=/shop');
    await guest(page).click();
    await expect(page).toHaveURL('/en/shop');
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
  const frame = page.locator(isMobile ? '.menu' : 'header');
  await expect(frame.getByRole('link', { name: 'Omar' })).toHaveAttribute('href', '/en/account#me');
  await expect(frame.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  for (const [from, to] of [
    ['/en/sign-in?next=/cart', '/en/cart'], // signed in already
    ['/en/orders', '/en/account'], // their orders stand there
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  }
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
  await page.goto('/en/sign-in?next=/orders&error=access_denied');
  await expect(slab(page).getByRole('status').first()).toContainText('You are not signed in.');
  await guest(page).click();
  await expect(page).toHaveURL('/en/orders');
});

test('back from Google after far too long, or twice: the same page, and none of the library', async ({ page }) => {
  await page.goto('/api/auth/callback/google?state=over&code=x');
  await expect(page).toHaveURL(/\/sign-in\?error=/);
  await expect(slab(page).getByRole('status').first()).toContainText(/You are not signed in|لم يكتمل تسجيل الدخول/);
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
