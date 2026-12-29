import { expect, type Locator, test } from '@playwright/test';
import sharp from 'sharp';

// The parts of components/ui on the page /style. English texts, so that the test reads like the page.
test.beforeEach(({ page }) => page.goto('/en/style'));

test('a busy button keeps its width and its focus, and ignores presses', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Add to cart' }).first();
  const width = (await button.boundingBox())?.width;
  await button.click();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await expect(button).toBeFocused();
  await button.press('Enter');
  await button.click();
  await expect(page.getByRole('main').getByRole('status').first()).toHaveText('1');
  expect((await button.boundingBox())?.width).toBe(width);
});

test('the keyboard can be seen on the main button', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Add to cart' }).first();
  const ink = await page.locator('body').evaluate((body) => getComputedStyle(body).color);
  await button.focus();
  await expect(button).toHaveCSS('outline-style', 'solid');
  await expect(button).toHaveCSS('outline-color', ink);
});

test('high contrast mode leaves buttons and links their shape', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  for (const button of await page.getByRole('button', { name: 'Add to cart', exact: true }).all()) {
    const isLink = (await button.getAttribute('class')) === 'text-link';
    if (isLink) await expect(button).toHaveCSS('text-decoration-line', 'underline');
    else await expect(button).toHaveCSS('border-top', /^1px solid/);
  }
});

test('a long label in Arabic makes the button higher and stays whole', async ({ page }) => {
  await page.goto('/ar/style');
  const button = page.getByRole('button', { name: /^أضف علبة المساء/ });
  const [height, needed] = await button.evaluate((element) => [element.clientHeight, element.scrollHeight]);
  expect(height).toBeGreaterThan(60);
  expect(needed).toBeLessThanOrEqual(height ?? 0);
});

test('prices are seen as numbers and heard in words, in the order of the language', async ({ page }) => {
  const price = page.locator('p', { hasText: '135' }).first();
  await expect(price.locator('[dir=ltr]')).toHaveText('135');
  await expect(price.locator('s')).toHaveText('150');
  await expect(price).toMatchAriaSnapshot('- paragraph: AED 135 was AED 150');
  await expect(page.getByText('AED 1,234.50', { exact: true })).toBeAttached();
  await expect(page.getByText('Free', { exact: true }).first()).toBeVisible();
  await page.goto('/ar/style');
  await expect(price).toMatchAriaSnapshot('- paragraph: 135 درهم بدلًا من 150 درهم');
});

test('a photo offers only sizes that exist, and one that does not arrive leaves its ground', async ({ page }) => {
  await expect(page.getByAltText('small', { exact: true })).toHaveAttribute('srcset', /^\S+ 480w$/);
  await expect(page.getByAltText('cut-out')).toBeVisible();
  const missing = page.locator('img[alt="missing"]');
  await expect(missing).toHaveCount(1);
  await missing.evaluate((image) => image.scrollIntoView()); // it is only loaded near the screen
  await expect(missing).toBeHidden();
});

test('a time that is full can be reached but not chosen', async ({ page }) => {
  const times = page.getByRole('group', { name: 'Time' });
  const chosen = times.getByRole('radio', { name: '15:00' });
  const full = times.getByRole('radio', { name: '12:00 Full' });
  await chosen.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(full).toBeFocused();
  await expect(chosen).toBeChecked();
  await times.getByText('12:00').click({ force: true });
  await expect(chosen).toBeChecked();
  await times.getByText('18:00').click();
  await expect(times.getByRole('radio', { name: '18:00' })).toBeChecked();
});

test('the whole row can be pressed, but not one that does not fit', async ({ page }) => {
  const codes = page.getByRole('group', { name: 'Your codes' });
  await codes.getByText('EVENING25').click({ force: true });
  await expect(codes.getByRole('radio', { name: 'EVENING25' })).not.toBeChecked();
  await codes.getByText('WELCOME10').click();
  await expect(codes.getByRole('radio', { name: 'WELCOME10' })).toBeChecked();
});

test('after Back from another address nothing is marked that the page does not know of', async ({ page }) => {
  const time = page.getByRole('group', { name: 'Time' });
  const pickup = page.getByRole('radio', { name: /Pickup/ });
  await time.getByText('18:00').click();
  await pickup.locator('..').click();
  await expect(pickup).toBeChecked();
  await page.goto('about:blank');
  await page.goBack();
  await expect(time.getByRole('radio', { name: '15:00' })).toBeChecked();
  await expect(pickup).not.toBeChecked();
});

test('a row with nothing to choose has no control', async ({ page }) => {
  const row = page.locator('.option', { hasText: 'A box of 15 pieces' });
  await expect(row).toBeVisible();
  await expect(row.locator('input')).toHaveCount(0);
});

test('on the smallest phone both ways stand side by side, and nothing sticks out', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 600 });
  const cells = page.getByRole('group', { name: 'Delivery or pickup?' }).locator('.option');
  const [first, second] = await Promise.all((await cells.all()).map((cell) => cell.boundingBox()));
  expect(second?.y).toBe(first?.y);
  expect(second?.width).toBe(first?.width);
  expect(second?.x).toBeGreaterThan(first?.x ?? 0);
  await expect(cells.first()).toHaveCSS('border-width', '2px'); // the chosen one
  await expect(cells.last()).toHaveCSS('border-width', '1px');
  const colours = await cells.last().evaluate((cell) => {
    const { borderTopColor, borderBottomColor } = getComputedStyle(cell);
    return [borderTopColor, borderBottomColor];
  });
  expect(colours[1]).toBe(colours[0]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('what is chosen can be seen in high contrast mode', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByText('Make it a gift').click();
  const time = page.getByRole('group', { name: 'Time' }).getByText('18:00').locator('..');
  const look = async (control: Locator) =>
    sharp(await control.screenshot({ animations: 'disabled' }))
      .greyscale()
      .raw()
      .toBuffer();
  for (const control of [
    page.getByRole('checkbox', { name: 'Gift ribbon' }),
    time,
    page.getByRole('checkbox', { name: 'Show the old price' }),
  ]) {
    await control.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const before = await look(control);
    await control.click();
    const after = await look(control);
    const changed = before.filter((value, i) => Math.abs(value - (after[i] ?? value)) > 90);
    expect(changed.length).toBeGreaterThan(40);
  }
  await expect(time).toHaveCSS('forced-color-adjust', 'none'); // otherwise its words are white on white
});

test('at the limit the plus stays and says why', async ({ page }) => {
  const quantity = page.getByRole('group', { name: 'Quantity' }).first();
  const more = quantity.getByRole('button', { name: 'One more' });
  for (let i = 0; i < 2; i++) await more.click();
  await more.press('Enter');
  await expect(quantity.getByRole('status')).toHaveText('3');
  await expect(page.getByText('Only 3 boxes left')).toBeVisible();
  await expect(more).toBeFocused();
});

test('an error belongs to its field', async ({ page }) => {
  const field = page.getByLabel('Mobile');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(/^Enter a UAE mobile/);
});

test('a dialog starts on the harmless button and gives the focus back', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Cancel order' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Cancel this order?' });
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('on a phone lying on its side the whole dialog can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 200 });
  await page.getByRole('button', { name: 'Cancel order' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel this order?' });
  for (const part of [dialog.getByRole('button', { name: 'Cancel order' }), dialog.getByRole('heading')]) {
    await part.scrollIntoViewIfNeeded();
    await expect(part).toBeInViewport({ ratio: 0.9 });
  }
});

test('the bar waits at the lower edge, except in a very low window', async ({ page }) => {
  const next = page.getByRole('button', { name: 'Checkout' });
  await expect(next).toBeInViewport();
  await page.setViewportSize({ width: 600, height: 290 });
  await expect(next).not.toBeInViewport();
});

test('a message stands above the keyboard of a phone', async ({ page }) => {
  // The test browser has none, so it pretends that one covers the lower 300 px
  const free = await page.evaluate(() => {
    const view = window.visualViewport as VisualViewport;
    Object.defineProperty(view, 'height', { value: window.innerHeight - 300 });
    view.dispatchEvent(new Event('resize'));
    return view.height;
  });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => page.getByText('Saved').evaluate((element) => element.getBoundingClientRect().bottom))
    .toBeLessThan(free);
});

test('a message does not cover the buttons of a dialog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel order' }).click();
  // Less than the six seconds of the message: this click does not wait until it is gone
  await page.getByRole('button', { name: 'Keep it' }).click({ timeout: 3000 });
  await expect(page.getByRole('dialog', { name: 'Cancel this order?' })).toBeHidden();
});

test('one message at a time, above the bar, and "Undo" works once', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'On its way' });
  await page.getByRole('button', { name: 'Save' }).click();
  await opener.click();
  await expect(page.getByText('Order 1048 is on its way')).toBeVisible();
  await expect(page.getByText('Saved')).toBeHidden();
  const edge = (selector: string, side: 'top' | 'bottom') =>
    page.locator(selector).evaluate((element, side) => element.getBoundingClientRect()[side], side);
  await expect.poll(async () => (await edge('.bar', 'top')) - (await edge('.toast', 'bottom'))).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Undone')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a message leaves after six seconds, but not while the pointer rests on it', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en/style');
  await page.getByRole('button', { name: 'Save' }).click();
  const message = page.locator('.toast');
  await message.hover();
  await page.clock.runFor(10_000);
  await expect(message).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(4000);
  await expect(message).not.toHaveAttribute('data-ending-style');
  await page.clock.runFor(3000);
  await expect(message).toBeHidden({ timeout: 1000 }); // the clock goes on while the test waits
});
