import { expect, type Page, test } from '@playwright/test';
import { chocolate, db } from './database';
import { kept } from './kept-cart';

// Of the samples: Rose Box 155, Evening Box 165, Raspberry and Rose 140 with 3 left. A delivery costs 30, from 4 boxes on nothing
const ROSE = 'the-rose-box';
const EVENING = 'the-evening-box';
const RARE = 'raspberry-and-rose';
const lines = (page: Page) => page.locator('.cart .line');
const line = (page: Page, name: string | RegExp) => lines(page).filter({ hasText: name });
const total = (page: Page) => page.locator('.total');
const inHeader = (page: Page, name: string) => page.locator('.header').getByRole('link', { name, exact: true });
const button = (page: Page, name: string) => page.locator('.cart').getByRole('button', { name, exact: true });
const arrow = (page: Page) => inHeader(page, 'Back');

test('added, the cart opens. The same box adds up, and Back and the arrow return', async ({ page }) => {
  await page.goto(`/en/shop/${ROSE}`);
  await expect(inHeader(page, 'Cart')).toBeVisible();
  await page.getByRole('button', { name: /^Add to cart/ }).click();
  await expect(page).toHaveURL('/en/cart');
  await expect(page.getByRole('heading', { level: 1, name: 'Your cart' })).toBeFocused();
  await expect(line(page, 'The Rose Box')).toContainText('155');
  await expect(total(page)).toContainText('AED 185');
  await expect(total(page).locator('small')).toHaveText('Total with delivery');
  await expect(page.locator('.way')).toHaveText('3 more boxes and delivery is free');
  await expect(inHeader(page, 'Cart, 1 box')).toBeVisible();

  await arrow(page).click();
  await expect(page).toHaveURL(`/en/shop/${ROSE}`);
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: /^Add to cart/ }).click();
  await expect(inHeader(page, 'Cart, 3 boxes')).toBeVisible();
  await expect(lines(page)).toHaveCount(1);
  await expect(line(page, 'The Rose Box').locator('output')).toHaveText('3');
  await page.goBack();
  await expect(page).toHaveURL(`/en/shop/${ROSE}`);
});

test('the arrow of the cart never leads back to the checkout, also after a line was changed', async ({ page }) => {
  await kept(page, [{ slug: ROSE }]);
  await page.goto('/en/cart', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Checkout' }).click();
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await page.getByRole('link', { name: 'Change The Rose Box' }).click();
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: /^Save changes/ }).click();
  await expect(page).toHaveURL('/en/cart');
  await arrow(page).click();
  await expect(page).toHaveURL('/en/shop');
});

test('after the checkout and more shopping neither the arrow nor Escape ends there or in a circle', async ({
  page,
  isMobile,
}) => {
  await kept(page, [{ slug: ROSE }]);
  await page.goto('/en/shop', { waitUntil: 'networkidle' });
  await inHeader(page, 'Cart, 1 box').click();
  await page.getByRole('link', { name: 'Checkout' }).click();
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await page.getByRole('link', { name: 'Continue shopping' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Our chocolates');
  await inHeader(page, 'Cart, 1 box').click();
  for (const [title, address] of [
    ['Your cart', '/en/shop'],
    ['Our chocolates', '/en/cart'],
    ['Your cart', '/en/shop'],
    ['Our chocolates', '/en'],
  ] as const) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    if (title === 'Your cart' && !isMobile) await page.keyboard.press('Escape');
    else await arrow(page).click();
    await expect(page).toHaveURL(address);
  }
});

test('after a look at the checkout and "Back", the arrow leads to the chocolate one came from', async ({ page }) => {
  await page.goto(`/en/shop/${ROSE}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Add to cart/ }).click();
  await page.getByRole('link', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Checkout' })).toBeFocused(); // now the page has settled
  await page.goBack();
  await arrow(page).click();
  await expect(page).toHaveURL(`/en/shop/${ROSE}`);
});

test('one line names what everything in it contains, and goes with the last item', async ({ page }) => {
  await kept(page, [{ slug: ROSE }, { slug: RARE }]);
  const [rose, rare] = await Promise.all(
    [ROSE, RARE].map((slug) => db.product.findUniqueOrThrow({ where: { slug }, select: { allergens: true } })),
  );
  await page.goto('/en/cart');
  const contains = page.locator('.contains');
  for (const one of [...(rose?.allergens ?? []), ...(rare?.allergens ?? [])]) {
    await expect(contains).toContainText(one.toLowerCase());
  }
  await expect(contains).toHaveText(/^Contains .+\.$/);
  await expect(contains).toBeInViewport({ ratio: 1 });
  for (const name of ['The Rose Box', 'Raspberry and rose']) {
    await line(page, name).getByRole('button', { name: 'One less' }).click();
  }
  await expect(contains).toHaveCount(0);
});

test('as a gift: the line says so, and it can be changed on the page of its chocolate', async ({ page }) => {
  await page.goto(`/en/shop/${EVENING}`);
  await page.locator('summary').click();
  await page.getByLabel('A name on a chocolate plaque').fill('Sara');
  await page.getByRole('checkbox', { name: /^Gift ribbon/ }).check();
  await page.getByRole('checkbox', { name: /^Greeting card/ }).check();
  await page.getByRole('textbox', { name: 'What should the card say?' }).fill('Happy birthday!');
  await page.getByRole('button', { name: /^Add to cart/ }).click();
  await expect(line(page, 'The Evening Box')).toContainText('“Sara”, Greeting card “Happy birthday!”, Gift ribbon');
  await expect(line(page, 'The Evening Box')).toContainText('183');

  // Its words are what one presses to change them, and a link says that one can
  const change = line(page, 'The Evening Box').getByRole('link', { name: 'Change', exact: true });
  await expect(change).toHaveAttribute('href', /\/the-evening-box\?line=/);
  await line(page, 'The Evening Box').getByText('Happy birthday!').click({ force: true }); // the link below gets it
  await expect(page.getByLabel('A name on a chocolate plaque')).toHaveValue('Sara');
  await expect(page.getByRole('textbox', { name: 'What should the card say?' })).toHaveValue('Happy birthday!');
  await page.getByLabel('A name on a chocolate plaque').fill('Omar');
  await page.getByRole('checkbox', { name: /^Greeting card/ }).uncheck();
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: 'Save changes AED 350' }).click();
  await expect(page).toHaveURL('/en/cart');
  await expect(lines(page)).toHaveCount(1);
  await expect(line(page, 'The Evening Box')).toContainText('“Omar”, Gift ribbon');
  await expect(line(page, 'The Evening Box').locator('output')).toHaveText('2');

  // The page of the chocolate begins anew for the next one
  await page.goto(`/en/shop/${EVENING}`);
  await expect(page.getByRole('button', { name: 'Add to cart AED 165' })).toBeVisible();
});

test('a change that was given up on the page of its chocolate does not come back', async ({ page }) => {
  await kept(page, [{ slug: ROSE }]);
  await page.goto('/en/cart');
  await page.getByRole('link', { name: 'Change The Rose Box' }).click();
  await expect(page.getByRole('button', { name: 'Save changes AED 155' })).toBeVisible();
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(page.getByRole('button', { name: 'Save changes AED 310' })).toBeVisible();
  await page.goBack();
  const quantity = line(page, 'The Rose Box').locator('output');
  await expect(quantity).toHaveText('1');
  for (const number of ['2', '3', '4']) {
    await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
    await expect(quantity).toHaveText(number);
  }
  await page.getByRole('link', { name: 'Change The Rose Box' }).click();
  await expect(page.getByRole('button', { name: 'Save changes AED 620' })).toBeVisible();
});

test('the quantity, the way to free delivery, and a line that is removed and comes back', async ({ page }) => {
  await kept(page, [{ slug: ROSE }, { slug: EVENING, quantity: 2 }]);
  await page.goto('/en/cart');
  await expect(total(page)).toContainText('AED 515'); // 155 + 330 + 30
  await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
  await expect(line(page, 'The Rose Box')).toContainText('310');
  await expect(total(page)).toContainText('AED 640');
  await expect(total(page).locator('small')).toHaveText('Total');
  await expect(page.locator('.way')).toHaveText('Delivery is free');

  await line(page, 'The Rose Box').getByRole('button', { name: 'One less' }).click();
  const height = (await line(page, 'The Rose Box').boundingBox())?.height;
  await line(page, 'The Rose Box').getByRole('button', { name: 'One less' }).click();
  await expect(page.getByText('The Rose Box removed.')).toBeVisible();
  await expect(button(page, 'Undo')).toBeFocused();
  expect(Math.abs(((await page.locator('.removed').boundingBox())?.height ?? 0) - (height ?? 0))).toBeLessThan(3);
  await expect(total(page)).toContainText('AED 360');
  await button(page, 'Undo').click();
  await expect(lines(page).first()).toContainText('The Rose Box'); // at its old place
  await expect(total(page)).toContainText('AED 515');
});

test('all lines removed one after the other: every one can come back, until the cart is closed', async ({ page }) => {
  await kept(page, [{ slug: ROSE }, { slug: EVENING }, { slug: RARE }]);
  await page.goto('/en/cart');
  for (const name of ['The Evening Box', 'The Rose Box', 'Raspberry and rose']) {
    await line(page, name).getByRole('button', { name: 'One less' }).click();
  }
  await expect(page.locator('.removed')).toHaveText([
    /The Rose Box removed/,
    /The Evening Box removed/,
    /Raspberry and rose removed/,
  ]);
  await expect(page.locator('.cart .bar')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'See all chocolates' })).toBeInViewport({ ratio: 1 }); // or undo it
  await page.locator('.removed').nth(1).getByRole('button').click();
  await expect(line(page, 'The Evening Box')).toBeVisible();
  await expect(total(page)).toContainText('AED 195');
  await expect(page.getByRole('link', { name: 'See all chocolates' })).toHaveCount(0);

  await line(page, 'The Evening Box').getByRole('button', { name: 'One less' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart is empty');
  await page.getByRole('link', { name: 'See all chocolates' }).click();
  await expect(page).toHaveURL('/en/shop');
});

test('it survives a reload and the other language', async ({ page }) => {
  await kept(page, [{ slug: ROSE, inscription: 'سارة' }]);
  await page.goto('/en/cart');
  await page.reload();
  await expect(line(page, 'The Rose Box')).toContainText('“سارة”');
  await page.goto('/ar/cart');
  await expect(line(page, 'علبة الورد')).toContainText(/«.?سارة.?»/); // it keeps its own direction, with signs that nobody sees
  await expect(total(page)).toContainText('الإجمالي مع التوصيل');
  await expect(inHeader(page, 'السلة، علبة واحدة')).toBeVisible();
});

let made: { hidden: string; old: string } | undefined;
test.afterEach(async () => {
  if (!made) return;
  await db.product.delete({ where: { id: made.hidden } });
  await db.extra.delete({ where: { id: made.old } });
  made = undefined;
});

test('what cannot be ordered is said on its line, and "Checkout" leads there first', async ({ page }) => {
  const hidden = await chocolate({ nameEn: 'Gone for a test' });
  const texts = { nameEn: 'Old ribbon', nameAr: 'شريط قديم' };
  const old = await db.extra.create({ data: { ...texts, priceFils: 500, isAvailable: false } });
  made = { hidden: hidden.id, old: old.id };
  await kept(page, [
    { slug: ROSE, extras: [{ extraId: old.id }] },
    { slug: RARE, quantity: 5 },
    { slug: RARE },
    { slug: hidden.slug },
  ]);
  await page.goto('/en/cart');
  const ribbon = line(page, 'The Rose Box');
  const few = line(page, 'Raspberry and rose').first();
  const sold = line(page, 'Raspberry and rose').nth(1); // the first line has taken all three
  const gone = line(page, 'Gone for a test');
  await expect(ribbon).toContainText('Old ribbon is no longer available.');
  await expect(few).toContainText('Only 3 boxes left.');
  await expect(sold).toContainText('Sold out.');
  await expect(sold.locator('.price')).toBeEmpty(); // it is not in the total either
  await expect(gone).toContainText('No longer in the shop.');

  await page.getByRole('link', { name: 'Checkout' }).click();
  const first = page.locator('.cart').getByRole('status').filter({ hasText: 'Please decide about' });
  await expect(first).toHaveText(/^Please decide about .?The Rose Box.? first\.$/);
  await expect(ribbon).toBeFocused();
  await ribbon.getByRole('button', { name: 'Continue without it' }).click();
  await expect(ribbon).not.toContainText('Old ribbon');
  await expect(first).toContainText('Raspberry and rose'); // the next one that is in the way
  await few.getByRole('button', { name: 'Take 3' }).click();
  await expect(few.locator('output')).toHaveText('3');
  await sold.getByRole('button', { name: 'Continue without it' }).click();
  // The list does not move under the thumb that has just pressed
  const height = (await gone.boundingBox())?.height;
  await gone.getByRole('button', { name: 'Continue without it' }).click();
  expect(Math.abs(((await page.locator('.removed').last().boundingBox())?.height ?? 0) - (height ?? 0))).toBeLessThan(
    2,
  );
  await expect(first).toHaveCount(0);
  await expect(total(page)).toContainText('AED 575'); // 155 + 3 × 140
  await expect(page.locator('.problem')).toHaveText(['Only 3 boxes left.']); // why there cannot be more
});

test('a price that has changed is told once, also while something else is changed', async ({ page }) => {
  await kept(page, [{ slug: ROSE, seenFils: 15000 }]);
  await page.goto('/en/cart');
  const news = page.locator('.problem');
  await expect(news).toContainText('The price is now');
  await expect(news).toContainText('AED 155');
  await expect(news).toContainText('AED 150');
  await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
  await expect(total(page)).toContainText('AED 340');
  await expect(news).toBeVisible();
  await page.reload();
  await expect(total(page)).toContainText('AED 340');
  await expect(news).toHaveCount(0);
});

test('an older answer that arrives late does not count any more', async ({ page }) => {
  await kept(page, [{ slug: ROSE }]);
  await page.goto('/en/cart');
  await expect(total(page)).toContainText('AED 185');
  let letGo = () => {};
  const isHeld = new Promise<void>((held) => {
    page.route(
      ({ pathname }) => pathname === '/en/cart',
      async (route) => {
        const response = await route.fetch();
        held();
        await new Promise<void>((go) => {
          letGo = go;
        });
        await route.fulfill({ response });
      },
      { times: 1 },
    );
  });
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => seen.push(document.querySelector('.total')?.textContent ?? '')).observe(
      document.querySelector('.total') as Element,
      { subtree: true, childList: true, characterData: true, attributes: true },
    );
  });
  await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
  await isHeld;
  await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
  letGo();
  await expect(total(page)).toContainText('AED 495'); // 3 × 155 + 30
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen.join(' '));
  expect(seen).not.toContain('340'); // the one for two boxes
});

test('at 50, or at the last box, the line says why there cannot be more', async ({ page }) => {
  await kept(page, [
    { slug: EVENING, quantity: 49 },
    { slug: RARE, quantity: 2, seenFils: 13000 },
  ]);
  await page.goto('/en/cart');
  const few = line(page, 'Raspberry and rose');
  const more = few.getByRole('button', { name: 'One more' });
  await more.click();
  await expect(few.locator('p[role=status]')).toHaveText('Only 3 boxes left.'); // heard too, not only seen
  await expect(few).toContainText('The price is now'); // one does not hide the other
  await expect(more).toHaveAttribute('aria-disabled', 'true');
  const box = line(page, 'The Evening Box');
  await expect(box).toContainText('8,085');
  await expect(box).not.toContainText('Up to 50 at a time.');
  await box.getByRole('button', { name: 'One more' }).click();
  await expect(box.locator('p[role=status]')).toHaveText('Up to 50 at a time. For more, call us.');
});

test('without a connection the lines stay, and the total comes by itself afterwards', async ({ page }) => {
  await kept(page, [{ slug: ROSE }]);
  await page.goto('/en/cart');
  await expect(total(page)).toContainText('AED 185');
  const isAction = ({ pathname }: URL) => pathname === '/en/cart';
  await page.route(isAction, (route) => route.abort());
  await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
  await expect(total(page)).toHaveText('We will calculate this when you are back online.');
  await expect(line(page, 'The Rose Box')).toContainText('310');
  await page.unroute(isAction);
  await expect(total(page)).toContainText('AED 340', { timeout: 10_000 });
});

test('two tabs agree', async ({ page, context }) => {
  await kept(page, [{ slug: ROSE }, { slug: EVENING }]);
  await page.goto('/en/cart');
  const other = await context.newPage();
  await other.goto('/en/cart');
  await line(other, 'The Rose Box').getByRole('button', { name: 'One less' }).click();
  await expect(line(page, 'The Rose Box')).toHaveCount(0);
  await expect(total(page)).toContainText('AED 195');
  await expect(inHeader(page, 'Cart, 1 box')).toBeVisible();
});

test('more than 50 boxes together: the cart says so instead of "Checkout", unless a line has a problem of its own', async ({
  page,
}) => {
  const limit = page.locator('.cart .bar').getByText('Up to 50 at a time. For more, call us.');
  const checkout = page.locator('.cart').getByRole('link', { name: 'Checkout' });
  await kept(page, [{ slug: EVENING, quantity: 50 }, { slug: ROSE }]); // there are 60
  await page.goto('/en/cart');
  await expect(limit).toBeVisible();
  await expect(checkout).toHaveCount(0);
  await line(page, 'The Rose Box').getByRole('button', { name: 'One less' }).click();
  await expect(checkout).toBeVisible();
  await expect(limit).toHaveCount(0);

  await kept(page, [{ slug: RARE, quantity: 50 }, { slug: ROSE }]); // there are 3
  await page.goto('/en/cart');
  const few = line(page, 'Raspberry and rose');
  await expect(few).toContainText('Only 3 boxes left');
  await checkout.click(); // leads to the line
  await expect(page).toHaveURL('/en/cart');
  await expect(few).toBeFocused();
  await expect(limit).toHaveCount(0);
});

test('the bag in the header holds 150 items too, and never touches the name of the shop', async ({ page }) => {
  await kept(
    page,
    [ROSE, EVENING, 'the-garden-box'].map((slug) => ({ slug, quantity: 50 })),
  );
  // On the first page a phone also has "Sign in" there
  for (const address of ['/en/cart', '/en', '/ar']) {
    for (const width of [320, 360, 1440]) {
      await page.setViewportSize({ width, height: 600 });
      await page.goto(address);
      await expect(page.locator('.header .bag')).toHaveText('150');
      // Everything that stands in the header, from its beginning to its end
      const parts = await page.locator('.header > a, .header > * > :not(.menu)').evaluateAll((all) =>
        all
          .map((one) => one.getBoundingClientRect())
          .filter(({ width }) => width > 1)
          .map(({ left, right }) => ({ left, right }))
          .sort((a, b) => a.left - b.left),
      );
      expect(parts.length).toBeGreaterThan(2);
      expect(parts[0]?.left).toBeGreaterThanOrEqual(0);
      expect(parts.at(-1)?.right).toBeLessThanOrEqual(width);
      for (const [n, { left }] of parts.entries()) {
        expect(left, `${address} at ${width}`).toBeGreaterThanOrEqual(parts[n - 1]?.right ?? 0);
      }
    }
  }
});

test('a browser that keeps nothing: the cart works as long as the tab is open', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await page.addInitScript(() => {
    for (const name of ['getItem', 'setItem', 'removeItem']) {
      Object.defineProperty(Storage.prototype, name, {
        value: () => {
          throw new DOMException('refused', 'SecurityError');
        },
      });
    }
  });
  await page.goto(`/en/shop/${ROSE}`);
  await page.getByRole('button', { name: /^Add to cart/ }).click();
  await expect(line(page, 'The Rose Box')).toBeVisible();
  await line(page, 'The Rose Box').getByRole('button', { name: 'One more' }).click();
  await expect(total(page)).toContainText('AED 340');
  expect(errors).toEqual([]);
});

test('something strange in the browser is an empty cart, and a line nobody knows is left out', async ({ page }) => {
  await page.goto('/en/about');
  await page.evaluate(() => localStorage.setItem('cart', '{"v":1,"at":"yesterday","lines":{}}'));
  await page.goto('/en/cart');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart is empty');
  await kept(page, [{ slug: ROSE }, { slug: 'nobody-knows', productId: 'nobody-knows' }]);
  await page.goto('/en/cart');
  await expect(total(page)).toContainText('AED 185');
  await expect(page.locator('.cart li')).toHaveCount(1);
});

test('30 lines: the list scrolls inside, "Checkout" stays, and one more does not fit', async ({ page }) => {
  await kept(
    page,
    Array.from({ length: 30 }, (_, n) => ({ slug: EVENING, inscription: `Guest ${n}` })),
  );
  await page.goto('/en/cart');
  await expect(lines(page).last()).toContainText('Guest 29');
  await expect(lines(page)).toHaveCount(30);
  await expect(page.getByRole('link', { name: 'Checkout' })).toBeInViewport({ ratio: 1 });
  await lines(page).last().scrollIntoViewIfNeeded();
  await expect(lines(page).last()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('link', { name: 'Checkout' })).toBeInViewport({ ratio: 1 });

  await page.goto(`/en/shop/${ROSE}`);
  await page.getByRole('button', { name: /^Add to cart/ }).click();
  await expect(page.getByText('Your cart is full with 30 different boxes.')).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveURL(`/en/shop/${ROSE}`);
});

test('without scrolling one sees four lines on a phone and six on a computer', async ({ page }) => {
  const slugs = [ROSE, EVENING, RARE, 'the-garden-box', 'the-saffron-box', 'pistachio-and-orange-blossom'];
  await kept(
    page,
    slugs.map((slug) => ({ slug })),
  );
  for (const [width, height, seen] of [
    [390, 664, 4],
    [1440, 900, 6],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const language of ['en', 'ar']) {
      await page.goto(`/${language}/cart`);
      await expect(lines(page).getByRole('link')).toHaveCount(6); // the real ones, the grey ones before them are lines too
      const { last, end } = await page.evaluate(
        (line) => ({
          last: document.querySelectorAll('.cart .line')[line]?.getBoundingClientRect().bottom ?? Number.NaN,
          end: document.querySelector('.cart .bar')?.getBoundingClientRect().top ?? Number.NaN,
        }),
        seen - 1,
      );
      expect(last).toBeLessThanOrEqual(end);
      expect(end).toBeLessThan(height);
    }
  }
});

test('Escape closes the cart, but an open menu first. Whoever came straight here lands in the shop', async ({
  page,
}) => {
  await kept(page, [{ slug: ROSE }]);
  await page.goto('/en/cart');
  await expect(total(page)).toContainText('AED 185');
  if ((page.viewportSize()?.width ?? 0) < 901) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeHidden();
    await expect(page).toHaveURL('/en/cart');
  }
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/en/shop');
});
