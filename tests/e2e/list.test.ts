import { expect, type Page, test } from '@playwright/test';
import { covered } from './covered';
import { db } from './database';
import { kept } from './kept-cart';

// All chocolates on one page, and the cart filled without opening one (FR-LST-01 to 03).
// Of the samples: Rose Box 155, Evening Box 165, Raspberry and Rose 140 with 3 left. A delivery costs 30, from 4 boxes on nothing
const [ROSE, EVENING, RARE] = ['The Rose Box', 'The Evening Box', 'Raspberry and rose'];
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 901;
const row = (page: Page, name: string) =>
  page.locator('.list > li').filter({ has: page.getByRole('heading', { name, exact: true }) });
const add = (page: Page, name: string) => row(page, name).getByRole('button', { name: `Add ${name}`, exact: true });
const more = (page: Page, name: string) => row(page, name).getByRole('button', { name: 'One more' });
const less = (page: Page, name: string) => row(page, name).getByRole('button', { name: 'One less' });
const count = (page: Page, name: string) => row(page, name).locator('output');
const bag = (page: Page, says: string) => page.locator('.header').getByRole('link', { name: says, exact: true });
const bar = (page: Page) => page.locator('main > .bar');

test.afterAll(() => db.$disconnect());

test('all of them stand there, with a sentence, a price and one note at most, and what holds for all is above', async ({
  page,
}) => {
  await page.goto('/en/shop');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Our chocolates');
  await expect(page.locator('.list-head p')).toHaveText(
    /^Every box holds 15 pieces\. The earliest delivery is .+ between .+ and .+\.$/,
  );
  await expect(page.locator('.list h2')).toHaveText([
    EVENING,
    ROSE,
    'The Garden Box',
    'The Saffron Box',
    RARE,
    'Pistachio and orange blossom',
  ]);
  await expect(row(page, ROSE)).toContainText('Raspberry, rose and white chocolate.');
  await expect(row(page, RARE)).toContainText('Only 3 boxes left');
  await expect(row(page, 'Pistachio and orange blossom')).toContainText(/AED 135.* was AED 150/);
  for (const one of await page.locator('.list > li').all()) {
    expect(await one.getByText(/^(New|Only|Most|Sold)/).count()).toBeLessThanOrEqual(1);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('one sees them all, with their prices, and can open each', async ({ page }) => {
    await page.goto('/en/shop');
    await expect(page.locator('.list h2')).toHaveCount(6);
    await expect(row(page, ROSE)).toContainText('AED 155');
    await expect(row(page, ROSE).getByRole('img')).toBeVisible();
    await row(page, ROSE).getByRole('link').click();
    await expect(page).toHaveURL('/en/shop/the-rose-box');
  });
});

test('add, one more, back at zero: one button all the time, and the cart holds what the list says', async ({
  page,
  browserName,
}) => {
  await page.goto('/en/shop');
  await add(page, ROSE).click();
  await expect(count(page, ROSE)).toHaveText('1');
  // It is the button that said "Add". In Safari a tap gives no focus
  if (browserName !== 'webkit') await expect(more(page, ROSE)).toBeFocused();
  await expect(bag(page, 'Cart, 1 box')).toBeVisible();
  await expect(page).toHaveURL('/en/shop'); // the cart does not open by itself here
  await more(page, ROSE).click();
  await add(page, EVENING).click();
  await expect(bag(page, 'Cart, 3 boxes')).toBeVisible();
  await expect(bar(page)).toBeVisible({ visible: isPhone(page) });
  if (isPhone(page)) {
    await expect(bar(page).locator('.total')).toContainText('AED 505'); // 310 + 165 + 30
    await expect(bar(page).locator('.total small')).toHaveText('with delivery, free from 4 boxes');
    await more(page, EVENING).click();
    await expect(bar(page).locator('.total')).toHaveText(/AED 640.*Delivery is free$/);
    await less(page, EVENING).click();
  }

  await less(page, ROSE).click();
  await less(page, ROSE).click();
  await expect(add(page, ROSE)).toBeFocused(); // the button that was pressed is gone
  const photo = await row(page, EVENING).locator('img').getAttribute('src');
  await expect(count(page, ROSE)).toBeEmpty();
  await (isPhone(page) ? bar(page).getByRole('link', { name: 'See cart' }) : bag(page, 'Cart, 1 box')).click();
  await expect(page.locator('.cart .line')).toHaveCount(1);
  await expect(page.locator('.cart .line')).toContainText(EVENING);
  const last = page.locator('.stage .piece img'); // the one that was added last
  await expect(last).toHaveAttribute('src', new RegExp(`^${photo?.replace(/\d+\.avif$/, '')}`));
  await page.getByRole('link', { name: 'Continue shopping' }).click();
  await expect(page).toHaveURL('/en/shop');
  await expect(count(page, EVENING)).toHaveText('1');
});

test('a box with a name in chocolate counts, and is never taken out here', async ({ page }) => {
  await kept(page, [{ slug: 'the-rose-box', inscription: 'Sara' }, { slug: 'the-rose-box' }]);
  await page.goto('/en/shop');
  await expect(count(page, ROSE)).toHaveText('2');
  await less(page, ROSE).click();
  await expect(count(page, ROSE)).toHaveText('1');
  await expect(less(page, ROSE)).toBeDisabled();
  await less(page, ROSE).click({ force: true });
  await expect(count(page, ROSE)).toHaveText('1');
  await more(page, ROSE).click();
  await page.goto('/en/cart');
  await expect(page.locator('.cart .line')).toHaveText([/“Sara”/, /The Rose Box/]);
});

test('no more than there is, no more than 50, no more than 30 different boxes, and it says why', async ({ page }) => {
  const last = Array.from({ length: 28 }, (_, n) => ({ slug: 'the-garden-box', inscription: `Guest ${n}` }));
  await kept(page, [{ slug: 'raspberry-and-rose', quantity: 2 }, { slug: 'the-evening-box', quantity: 49 }, ...last]);
  await page.goto('/en/shop');
  await more(page, RARE).click();
  await expect(count(page, RARE)).toHaveText('3');
  await expect(more(page, RARE)).toBeDisabled();
  await expect(row(page, RARE).getByText('Only 3 boxes left')).toHaveCount(2); // the second one only for screen readers
  await more(page, RARE).click({ force: true });
  await expect(count(page, RARE)).toHaveText('3');
  await more(page, EVENING).click();
  await expect(more(page, EVENING)).toBeDisabled();
  await expect(row(page, EVENING)).toContainText('Up to 50 at a time. For more, call us.');
  await more(page, EVENING).click({ force: true });
  await expect(count(page, EVENING)).toHaveText('50');
  // 28 names, two plain ones: the 31st line does not fit
  await add(page, ROSE).click();
  await expect(row(page, ROSE)).toContainText('Your cart is full with 30 different boxes.');
  await expect(count(page, ROSE)).toBeEmpty();
});

test('whoever presses minus once too often stays on the page', async ({ page }) => {
  await page.goto('/en/shop');
  await add(page, ROSE).click();
  const box = await less(page, ROSE).boundingBox();
  if (!box) throw new Error('not there');
  for (let n = 0; n < 3; n++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(count(page, ROSE)).toBeEmpty();
  await page.waitForTimeout(500); // by now the chocolate would be open
  await expect(page).toHaveURL('/en/shop');
});

test('ten quick taps are ten boxes, and another tab knows it at once', async ({ page, context }) => {
  await page.goto('/en/shop');
  const other = await context.newPage();
  await other.goto('/en/shop');
  await add(page, ROSE).evaluate((button: HTMLButtonElement) => {
    for (let n = 0; n < 10; n++) button.click();
  });
  await expect(count(page, ROSE)).toHaveText('10');
  await expect(count(other, ROSE)).toHaveText('10');
  await less(other, ROSE).click();
  await expect(count(page, ROSE)).toHaveText('9');
});

test('with the keyboard alone', async ({ page }) => {
  await page.goto('/en/shop');
  await row(page, ROSE).getByRole('link', { name: ROSE }).focus();
  for (const key of ['Tab', 'Enter', 'Enter']) await page.keyboard.press(key);
  await expect(count(page, ROSE)).toHaveText('2');
  for (const key of ['Shift+Tab', 'Enter', 'Enter']) await page.keyboard.press(key);
  await expect(add(page, ROSE)).toBeFocused();
  await expect(count(page, ROSE)).toBeEmpty();
});

test('the rest of the row opens the chocolate, and "Back" leads to the same place with the same number', async ({
  page,
}) => {
  await page.goto('/en/shop');
  const last = row(page, 'Pistachio and orange blossom');
  await last.getByRole('button', { name: /^Add/ }).click();
  await expect(last.locator('output')).toHaveText('1');
  const photo = last.locator(':scope > :first-child');
  await photo.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await photo.click({ force: true }); // whatever lies there
  await expect(page).toHaveURL('/en/shop/pistachio-and-orange-blossom');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.goBack();
  await expect(last.locator('output')).toHaveText('1');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
});

test('without a connection the cart fills all the same, and the total follows', async ({ page, context }) => {
  test.skip(!isPhone(page), 'the total stands in the bar of the phone');
  await page.goto('/en/shop', { waitUntil: 'networkidle' });
  await context.setOffline(true);
  await add(page, ROSE).click();
  await expect(count(page, ROSE)).toHaveText('1');
  await expect(bar(page)).toContainText('We will calculate this when you are back online.');
  await context.setOffline(false);
  await expect(bar(page).locator('.total')).toContainText('AED 185', { timeout: 10_000 });
});

test('in Arabic', async ({ page }) => {
  await page.goto('/ar/shop');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('الشوكولاتة');
  await expect(page.locator('.list-head p')).toHaveText(/^في كل علبة 15 حبة\. أقرب موعد للتوصيل .+\.$/);
  const rose = row(page, 'علبة الورد');
  await rose.getByRole('button', { name: 'أضف علبة الورد' }).click();
  await expect(rose.locator('output')).toHaveText('1');
  if (isPhone(page)) await expect(bar(page)).toContainText('مع التوصيل، وهو مجاني من 4 علب');
});

test('with the keyboard, from the end to the beginning: nothing that has the focus stands behind the header', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 600 });
  await page.goto('/en/shop', { waitUntil: 'networkidle' });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); // on a phone the header is gone now
  await page.locator('.list a, .list button').last().focus();
  const isInList = () => page.evaluate(() => Boolean(document.activeElement?.closest('.list')));
  let steps = 0;
  for (; await isInList(); steps++) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
    await expect.poll(() => covered(page)).toBe('');
  }
  expect(steps).toBe(browserName === 'webkit' ? 6 : 12); // six names and six buttons, on an iPhone the buttons only
});
