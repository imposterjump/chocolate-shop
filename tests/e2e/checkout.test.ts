import { expect, type Page, test } from '@playwright/test';
import { choose, kept } from './kept-cart';

// Of the samples: Rose Box 155, a delivery costs 30, three emirates, three branches, four times a day
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const option = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const total = (page: Page) => page.locator('.total');
const errors = (page: Page) => page.locator('.asks [id$=-error], [data-wrong]');
const place = (page: Page) => page.getByRole('button', { name: 'Place order' }).click();

async function checkout(page: Page) {
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.goto('/en/checkout');
  await expect(total(page)).toContainText('AED 185');
}
async function fill(page: Page, words: Record<string, string>) {
  for (const [name, text] of Object.entries(words)) await field(page, name).fill(text);
}
const ADDRESS = { Area: 'Al Safa', 'Street, building and flat': 'Street 12, Villa 3' };
const SARA = { Name: 'سارة أحمد', Mobile: '+971 50 123 4567', Email: 'sara@example.com' };

test('an empty form says at every field what to do, and leads to the first one', async ({ page, isMobile }) => {
  await checkout(page);
  await expect(option(page, /^Delivery/)).toBeChecked();
  await expect(option(page, /^The earliest time/)).toBeChecked();
  await expect(group(page, 'Emirate').getByRole('radio').first()).toBeChecked();
  await expect(option(page, 'Cash on delivery')).toBeChecked();
  await expect(errors(page)).toHaveCount(0);
  await place(page);
  await expect(errors(page)).toHaveText([/area/, /street/, /your name/, /UAE mobile/, /email/]);
  await expect(field(page, 'Area')).toBeFocused();
  await expect(field(page, 'Area')).toBeInViewport({ ratio: 1 });
  if (isMobile) {
    // Every field that gets the focus stands above the bar, also while a keyboard takes half of the page
    await page.setViewportSize({ width: 390, height: 330 });
    for (const name of ['Area', 'Street, building and flat', 'Name', 'Mobile', 'Email']) {
      await field(page, name).focus();
      const bar = (await page.locator('.bar').boundingBox())?.y ?? 0;
      await field(page, name).evaluate((input) => input.scrollIntoView({ block: 'nearest' })); // as a phone does
      const box = await field(page, name).boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(bar + 1);
    }
  }

  await fill(page, { ...ADDRESS, ...SARA });
  await expect(errors(page)).toHaveCount(0);
  await expect(page).toHaveURL('/en/checkout'); // nothing of it stands in the address
});

test('pickup and back: the total follows, and everything typed is still there', async ({ page }) => {
  await checkout(page);
  await fill(page, { ...ADDRESS, ...SARA });
  await page.getByRole('checkbox', { name: 'Someone else will receive it' }).check();
  await fill(page, { 'Name of the recipient': 'Lina' });

  await choose(option(page, /^Pickup/));
  await expect(total(page)).toContainText('AED 155');
  await expect(page.getByRole('heading', { name: 'When will you pick it up?' })).toBeVisible();
  await expect(field(page, 'Area')).toHaveCount(0);
  await expect(field(page, 'Name of the recipient')).toHaveCount(0);
  await expect(option(page, 'Cash at the branch')).toBeChecked();
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveCount(3);
  await place(page);
  await expect(errors(page)).toHaveText(['Choose a branch.']);
  await expect(errors(page)).toBeFocused();
  await choose(option(page, /^Al Majaz/));
  await expect(errors(page)).toHaveCount(0);

  await page.reload();
  await expect(option(page, /^Al Majaz/)).toBeChecked();
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await expect(page).toHaveURL('/en/cart');
  await expect(total(page)).toHaveText(/AED 155.*Total$/); // the cart knows that nothing is delivered
  await expect(page.locator('.way')).toHaveCount(0); // and promises no free delivery
  await page.getByRole('link', { name: 'Checkout' }).click();
  await expect(option(page, /^Pickup/)).toBeChecked();
  await choose(option(page, /^Delivery/));
  await expect(total(page)).toContainText('AED 185');
  await expect(field(page, 'Area')).toHaveValue('Al Safa');
  await expect(field(page, 'Name')).toHaveValue('سارة أحمد');
  await expect(field(page, 'Name of the recipient')).toHaveValue('Lina');
});

test('another day and another time, also with the calendar and only with the keys', async ({ page, browserName }) => {
  await checkout(page);
  await choose(option(page, 'Choose a day and time'));
  const days = group(page, 'Day').getByRole('radio');
  const times = group(page, 'Time').getByRole('radio');
  await expect(days).toHaveCount(5);
  await expect(group(page, 'Day').getByRole('radio', { checked: true })).toHaveCount(1);
  await choose(days.nth(2));
  await choose(times.nth(1));
  await choose(days.nth(3));
  await expect(times.nth(1)).toBeChecked(); // the same time on another day

  const another = group(page, 'Day').getByRole('button');
  await expect(another).toHaveText('Another date');
  await another.click();
  const calendar = page.getByRole('dialog', { name: 'Another date' });
  await expect(calendar.locator('[aria-current=true]')).toBeFocused();
  // Not in the colour of its label: around it lies the page
  const ink = await page.locator('body').evaluate((body) => getComputedStyle(body).color);
  await expect(calendar.locator('[aria-current=true]')).toHaveCSS('outline-color', ink);
  // In high contrast mode the browser would take its colour away, and it would look like every other day
  await page.emulateMedia({ forcedColors: 'active' });
  if (browserName !== 'webkit') {
    await expect(calendar.locator('[aria-current=true]')).toHaveCSS('forced-color-adjust', 'none');
  }
  await page.emulateMedia({ forcedColors: 'none' });
  await page.keyboard.press('ArrowDown');
  await expect(calendar.locator('[aria-current=true]')).not.toBeFocused();
  const wanted = await calendar.locator('button:focus').textContent();
  await page.keyboard.press('Enter');
  await expect(calendar).toBeHidden();
  await expect(another).toBeFocused();
  await expect(another).toHaveCSS('outline-color', ink);
  await expect(another).toContainText(new RegExp(`\\D${wanted} `));
  await expect(group(page, 'Day').getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(times.nth(1)).toBeChecked();

  // A day before the first one cannot be had
  await another.click();
  while (await calendar.getByRole('button', { name: 'Earlier month' }).isVisible()) {
    await calendar.getByRole('button', { name: 'Earlier month' }).click();
  }
  await expect(calendar.locator('tbody [aria-disabled=true]').first()).toBeVisible();
  await calendar.locator('tbody [aria-disabled=true]').first().click({ force: true });
  await expect(calendar).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(another).toContainText(new RegExp(`\\D${wanted} `));

  await page.reload();
  await expect(group(page, 'Day').getByRole('button')).toContainText(new RegExp(`\\D${wanted} `));
  await choose(option(page, /^The earliest time/));
  await expect(group(page, 'Day')).toHaveCount(0);
});

test('in Arabic the next day of the calendar is on the left', async ({ page }) => {
  await kept(page, [{ slug: 'the-rose-box' }]);
  await page.goto('/ar/checkout');
  await choose(page.locator('input[name=when]').nth(1));
  await page.locator('.choices button').click();
  const day = async () => Number(await page.locator('.dialog button:focus').textContent());
  await expect(page.locator('.dialog [aria-current=true]')).toBeFocused();
  const before = await day();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(day).not.toBe(before);
  expect([before + 1, 1]).toContain(await day());
});

test('for somebody else: the driver calls them, and the buyer may be abroad', async ({ page }) => {
  await checkout(page);
  await fill(page, { ...ADDRESS, ...SARA, Mobile: '+44 7911 123456' });
  await place(page);
  await expect(errors(page)).toHaveText([/UAE mobile/]);
  await page.getByRole('checkbox', { name: 'Someone else will receive it' }).check();
  await expect(option(page, 'Card')).toBeChecked();
  await expect(option(page, /^Cash on delivery/)).toHaveAccessibleName(
    /The person receiving it will be asked to pay\./,
  );
  await place(page);
  await expect(errors(page)).toHaveText([/who receives it/, /UAE mobile/]);
  await fill(page, { 'Name of the recipient': 'Lina', 'UAE mobile of the recipient': '055 123 4567' });
  await expect(errors(page)).toHaveCount(0);
});

test('nothing is wrong while one types, only after leaving. "Next" on the keyboard goes on', async ({ page }) => {
  await checkout(page);
  await field(page, 'Mobile').pressSequentially('050 12');
  await expect(errors(page)).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(field(page, 'Email')).toBeFocused();
  await expect(errors(page)).toHaveText([/UAE mobile/]);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('End');
  await page.keyboard.type('3 4567');
  await expect(errors(page)).toHaveCount(0);
  // Left empty is not wrong yet, and no key but the button sends the form
  await field(page, 'Email').focus();
  await page.keyboard.press('Enter');
  await option(page, 'Card').focus();
  await page.keyboard.press('Enter');
  await expect(option(page, 'Card')).toBeFocused();
  await expect(errors(page)).toHaveCount(0);
});

test('the last look shows every word that was typed', async ({ page, isMobile }) => {
  await kept(page, [
    { slug: 'the-evening-box', inscription: 'سارة' },
    { slug: 'raspberry-and-rose', quantity: 2 },
  ]);
  await page.goto('/en/checkout');
  await expect(total(page)).toContainText('AED 475'); // 165 + 2 × 140 + 30
  if (isMobile) {
    await expect(page.locator('.look')).toContainText('3 boxes');
    await page.locator('.look summary').click();
  }
  const lines = page.locator('.packed li').filter({ visible: true });
  await expect(lines).toHaveText([/1 × The Evening Box.*On the plaque: .سارة/, /2 × Raspberry and rose/]);
  await page.getByRole('link', { name: 'Change' }).filter({ visible: true }).click();
  await expect(page).toHaveURL('/en/cart');
});

test('with an empty cart there is nothing to check out', async ({ page }) => {
  await page.goto('/en/checkout');
  await expect(page).toHaveURL('/en/cart');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart is empty');
});
