import { expect, type Page, test } from '@playwright/test';
import { line, shows, stands } from './turns';

const LATER = 31_000;
/** The addresses at which the open page has asked for itself again */
const askedBy = (page: Page) => {
  const asked: string[] = [];
  page.on('request', (request) => request.url().includes('_rsc') && asked.push(request.url()));
  return asked;
};
const lookAway = (page: Page, away: boolean) =>
  page.evaluate((away) => {
    Object.defineProperty(document, 'hidden', { value: away, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, away);

/** From now on the server no longer sends this box for the stage. */
const withoutBox = (page: Page, slug: string) =>
  page.route(/_rsc/, async (route) => {
    const response = await route.fetch();
    const text = await response.text();
    const [, json = '[]'] = text.match(/"boxes":(\[\{.*?\}\])(?=,"texts")/) ?? [];
    const boxes: { slug: string; photo: object }[] = JSON.parse(json);
    const body = text
      .replace(json, () => JSON.stringify(boxes.filter((box) => box.slug !== slug)))
      // The grid only points at the photos of the boxes, by their number
      .replace(/"\$\w+:[\w:]+:boxes:(\d+):photo"/g, (_, at) => JSON.stringify(boxes[at]?.photo));
    await route.fulfill({ response, body });
  });

test('fewer boxes, no ribbon, nothing for a gift, sold out: what one has chosen follows', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en/shop/the-evening-box');
  await page.waitForLoadState('networkidle');
  const button = page.getByRole('button', { name: /^Add to cart/ });
  await page.locator('summary').click();
  await page.getByRole('checkbox', { name: /^Gift ribbon/ }).check();
  for (let i = 1; i < 8; i++) await page.getByRole('button', { name: 'One more' }).click();
  await expect(button).toHaveAccessibleName('Add to cart AED 1,400'); // 8 times 165 + 10

  /** The next answer of the server differs in this */
  const changes = async (from: RegExp, to: string) => {
    await page.route(/_rsc/, async (route) => {
      const response = await route.fetch();
      const text = await response.text();
      expect(text).toMatch(from);
      await route.fulfill({ response, body: text.replace(from, to) });
    });
    await page.clock.fastForward(LATER);
  };
  await changes(/"max":\d+/, '"max":3');
  await expect(button).toHaveAccessibleName('Add to cart AED 525');
  await expect(page.locator('.bar')).toContainText('Only 3 boxes left');
  await changes(/"extras":\[[^\]]*\]/, '"extras":[]');
  await expect(button).toHaveAccessibleName('Add to cart AED 1,320'); // there are enough again
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await changes(/"hasPlaque":true\}(,"fils":.*?"extras":)\[[^\]]*\]/, '"hasPlaque":false}$1[]');
  await expect(page.getByText('Make it a gift')).toHaveCount(0);
  await changes(/"max":\d+/, '"max":0');
  await expect(button).toHaveCount(0);
});

test('an open page asks for new prices every 30 seconds, but only while somebody looks at it', async ({ page }) => {
  await page.clock.install();
  const asked = askedBy(page);
  await page.goto('/en');
  await stands(page); // now the page listens
  expect(asked).toHaveLength(0);
  await page.clock.fastForward(LATER);
  await expect.poll(() => asked.length).toBe(1);

  await lookAway(page, true);
  await page.clock.fastForward(10 * LATER);
  await page.waitForTimeout(500);
  expect(asked).toHaveLength(1);
  await lookAway(page, false); // whoever comes back sees it at once, not at the next look at the clock
  await expect.poll(() => asked.length, { timeout: 1500 }).toBe(2);
  await lookAway(page, true);
  await lookAway(page, false); // but not every time
  await page.waitForTimeout(500);
  expect(asked).toHaveLength(2);
});

test('without an answer from the server an open page stays, with what one has chosen', async ({ page, context }) => {
  await page.clock.install();
  const asked = askedBy(page);
  await page.goto('/en/shop/the-evening-box');
  const chosen = page.getByRole('group', { name: 'Quantity' });
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(chosen).toContainText('2');

  const stays = async () => {
    await page.clock.fastForward(LATER);
    await page.waitForTimeout(700);
    expect(asked).toHaveLength(0);
    await expect(chosen).toContainText('2');
  };
  await context.setOffline(true);
  await stays();
  await page.route(/health|_rsc/, (route) => route.fulfill({ status: 502, body: 'Bad gateway' })); // it starts again
  await context.setOffline(false);
  await stays();
  await page.unroute(/health|_rsc/);
  await page.clock.fastForward(LATER);
  await expect.poll(() => asked.length).toBe(1);
  await expect(chosen).toContainText('2');
});

test('a phone that is unlocked before its connection is back sees new prices soon after', async ({ page, context }) => {
  await page.clock.install();
  const asked = askedBy(page);
  await page.goto('/en');
  await stands(page);
  await context.setOffline(true);
  await page.clock.fastForward(LATER);
  await page.waitForTimeout(300);
  await context.setOffline(false);
  await page.clock.fastForward(3_000);
  await expect.poll(() => asked.length, { timeout: 1500 }).toBe(1);
});

test('after more than 30 seconds on a chocolate "Back" still leads to the place one came from', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en');
  const place = () => page.evaluate(() => scrollY);
  const last = page.locator('.tile').getByRole('link').last();
  await last.scrollIntoViewIfNeeded();
  const before = await place();
  expect(before).toBeGreaterThan(300);
  await last.click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // now the new page listens

  // The answer empties the memory of the other pages. Whoever goes back or forward has to ask for them once more
  const asked = askedBy(page);
  const refreshed = async (times: number) => {
    await page.clock.fastForward(LATER);
    await expect.poll(() => asked.length).toBe(times);
    await page.waitForLoadState('networkidle');
  };
  await refreshed(1);
  await page.getByRole('button', { name: 'One more' }).click();
  await page.evaluate(() => scrollTo(0, 60)); // where one is at last counts, not where one pressed something
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'More chocolates' })).toBeVisible();
  await expect.poll(place).toBe(before);
  expect(asked).toHaveLength(2);
  await refreshed(3);
  await page.goForward();
  await expect(page.getByRole('button', { name: /^Add to cart/ })).toBeVisible();
  await expect.poll(place).toBe(60);
  expect(asked).toHaveLength(4);
});

test('the photo on the stage is replaced meanwhile: the first one takes its place', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en/shop/the-rose-box');
  const onStage = page.locator('[data-turn]:not([hidden])');
  const chosen = page.locator('.shots input:checked');
  const first = await onStage.getAttribute('data-turn');
  await page.locator('.shots label').nth(1).click();
  await expect(onStage).not.toHaveAttribute('data-turn', first ?? '');
  const second = (await onStage.getAttribute('data-turn')) ?? '';
  await page.route(/_rsc/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll(second, 'another-photo') });
  });
  await page.clock.fastForward(LATER);
  await expect(page.locator('[data-turn="another-photo"]')).toBeAttached();
  await expect(onStage).toHaveAttribute('data-turn', first ?? '');
  await expect(chosen).toHaveValue(first ?? '');
});

test('the box on the stage is sold out meanwhile: the first one takes its place', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en');
  await line(page, 'The Garden Box').click();
  await stands(page);
  await shows(page, 'The Garden Box');
  await withoutBox(page, 'the-garden-box');
  await page.clock.fastForward(LATER);
  await shows(page, 'The Evening Box');
  await expect(line(page, 'The Garden Box')).toHaveCount(0);
  await line(page, 'The Saffron Box').click(); // and it goes on
  await shows(page, 'The Saffron Box');
});

test('a box is sold out while it is coming up: the first one comes instead', async ({ page }) => {
  await page.clock.install();
  await page.goto('/en');
  await stands(page);
  await withoutBox(page, 'the-garden-box');
  await page.clock.pauseAt(Date.now() + 1000); // from now on a turn only goes on when the clock does
  await line(page, 'The Garden Box').click();
  await expect(page.locator('.sinks:not([hidden])')).toHaveCount(1);
  await page.clock.fastForward(LATER);
  await expect(line(page, 'The Garden Box')).toHaveCount(0);
  await expect(page.locator('.turns [data-clock=runs]')).toHaveCount(0); // still in its turn
  await page.clock.resume();
  await stands(page);
  await shows(page, 'The Evening Box');
  await expect(page.locator('[data-turn="the-evening-box"] img')).toBeInViewport({ ratio: 0.8 });
});
