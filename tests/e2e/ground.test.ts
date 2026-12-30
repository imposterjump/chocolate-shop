import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';

// The first four canvases of /style are stages, the next four are tiles that nobody reaches.
type Spy = { contexts: Set<unknown>; gl?: WebGLRenderingContext };
declare global {
  interface Window {
    spy: Spy;
  }
}

/** Counts the WebGL canvases, and takes WebGL away if asked to. */
const watch = (page: Page, webgl = true) =>
  page.addInitScript((webgl) => {
    window.spy = { contexts: new Set() };
    const original = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (args[0] !== 'webgl') return original.apply(this, args);
      const gl = webgl ? original.apply(this, args) : null;
      if (gl) window.spy.contexts.add(gl);
      window.spy.gl = gl as WebGLRenderingContext;
      return gl;
    } as typeof HTMLCanvasElement.prototype.getContext;
  }, webgl);

const stage = (page: Page) => page.locator('canvas').first();

/** Red, green and blue of sixteen spots. */
const spots = (page: Page) =>
  stage(page).evaluate((canvas: HTMLCanvasElement) => {
    const paper = canvas.getContext('2d');
    return Array.from({ length: 16 }, (_, i) => {
      const [x, y] = [((i % 4) + 0.5) / 4, (Math.floor(i / 4) + 0.5) / 4];
      return [...(paper?.getImageData(canvas.width * x, canvas.height * y, 1, 1).data.slice(0, 3) ?? [])];
    });
  });
const brightness = async (page: Page) => (await spots(page)).flat().reduce((sum, value) => sum + value, 0) / 48;

async function moves(page: Page) {
  const before = JSON.stringify(await spots(page));
  await page.waitForTimeout(600);
  return JSON.stringify(await spots(page)) !== before;
}

test('all stages move with one WebGL canvas, and only while they are in view', async ({ page }) => {
  await watch(page);
  await page.goto('/en/style');
  await expect(page.locator('canvas[data-painted]')).toHaveCount(4);
  expect(await moves(page)).toBe(true);
  expect(await page.evaluate(() => window.spy.contexts.size)).toBe(1);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(100);
  expect(await moves(page)).toBe(false);
});

test('a tile that nobody reaches is not painted, also when it is in view', async ({ page }) => {
  await page.goto('/en/style');
  await expect(page.locator('canvas[data-painted]')).toHaveCount(4);
  await page.locator('canvas').last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300); // ten pictures
  await expect(page.locator('canvas[data-painted]')).toHaveCount(4);
  await expect(page.locator('canvas')).toHaveCount(8);
});

test('"Stop the movement" works at once and is remembered', async ({ page }) => {
  await page.goto('/en/style');
  await expect(stage(page)).toHaveAttribute('data-painted');
  await page.getByRole('button', { name: 'Stop the movement' }).click();
  expect(await moves(page)).toBe(false);
  await page.reload();
  await expect(stage(page)).toHaveAttribute('data-painted');
  expect(await moves(page)).toBe(false);
  await page.getByRole('button', { name: 'Start the movement' }).click();
  expect(await moves(page)).toBe(true);
});

test('with reduced motion there is one still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/style');
  await expect(stage(page)).toHaveAttribute('data-painted');
  expect(await moves(page)).toBe(false);
  expect(await brightness(page)).toBeGreaterThan(60);
});

test('a new size gets a new picture: at full width on a fine screen, never under 390 px, elsewhere smaller', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/style');
  await expect(stage(page)).toHaveAttribute('data-painted');
  const isFine = await page.evaluate(() => devicePixelRatio >= 2);
  for (const [width, height] of [
    [320, 480],
    [890, 500],
  ] as const) {
    await page.setViewportSize({ width, height });
    const shown = await stage(page).evaluate((canvas) => canvas.getBoundingClientRect().width);
    const drawn = Math.round(isFine ? Math.max(shown, 390) : shown * 0.62);
    await expect.poll(() => stage(page).evaluate((canvas: HTMLCanvasElement) => canvas.width)).toBe(drawn);
    expect(await brightness(page)).toBeGreaterThan(60);
  }
});

test('a device that cannot keep up gets a still picture', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.requestAnimationFrame;
    window.requestAnimationFrame = (run) =>
      original((now) => {
        const end = performance.now() + 50;
        while (performance.now() < end); // so slow that not even 20 pictures come in a second
        run(now);
      });
  });
  await page.goto('/en/style');
  await expect(stage(page)).toHaveAttribute('data-painted');
  expect(await moves(page)).toBe(true);
  await expect.poll(() => moves(page), { timeout: 15_000 }).toBe(false);
  expect(await brightness(page)).toBeGreaterThan(20);
});

test('?at= freezes the liquid at one second, for screenshots', async ({ page }) => {
  const at = async (second: number) => {
    await page.goto(`/en/style?at=${second}`);
    await expect(stage(page)).toHaveAttribute('data-painted');
    return spots(page);
  };
  const first = await at(20);
  expect(await at(44)).not.toEqual(first);
  expect(await at(20)).toEqual(first);
});

test('if the engine cannot be loaded, the gradient stays and it is not asked for again and again', async ({ page }) => {
  let asked = 0;
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch();
    if (!(await response.text()).includes('uPitch')) return route.fulfill({ response }); // only the shader has it
    asked++;
    return route.fulfill({ status: 503 });
  });
  await page.goto('/en/style');
  await expect.poll(() => asked).toBeGreaterThan(0);
  await page.waitForTimeout(1500); // Next.js itself tries once more, after half a second
  const before = asked;
  const box = await stage(page).boundingBox();
  if (!box) throw new Error('The stage has no size');
  for (let step = 1; step < 12; step++) {
    await page.mouse.move(box.x + (box.width * step) / 12, box.y + 20);
    await page.waitForTimeout(40);
  }
  expect(asked).toBe(before);
  await expect(page.locator('canvas[data-painted]')).toHaveCount(0);
});

test('when the visitor chooses dark, the chocolate turns dark', async ({ page }) => {
  await page.goto('/en/style/stage');
  await expect(stage(page)).toHaveAttribute('data-painted');
  expect(await brightness(page)).toBeGreaterThan(150);
  await page.getByRole('contentinfo').getByRole('button', { name: 'Dark mode' }).click();
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => brightness(page)).toBeLessThan(90);
});

test('a lost context never leaves a black stage, and it goes on afterwards', async ({ page }) => {
  await watch(page);
  await page.goto('/en/style');
  await expect(stage(page)).toHaveAttribute('data-painted');
  await page.evaluate(() => {
    const switcher = window.spy.gl?.getExtension('WEBGL_lose_context');
    switcher?.loseContext();
    setTimeout(() => switcher?.restoreContext(), 1500);
  });
  await page.waitForTimeout(800); // until it has faded in
  // The last picture, or the gradient if the browser drops that too. Both are bright
  const { channels } = await sharp(await stage(page).screenshot()).stats();
  expect(channels[0]?.mean).toBeGreaterThan(150);
  await expect.poll(() => moves(page), { timeout: 8000 }).toBe(true);
});

test('the device takes all graphics away and gives them back: also a ground that stands still is there again', async ({
  playwright,
  baseURL,
}) => {
  const own = await playwright.chromium.launch({ channel: 'msedge' }); // the loss hits every page of a browser
  try {
    const page = await own.newPage({ baseURL, reducedMotion: 'reduce' });
    await page.goto('/en/style', { waitUntil: 'networkidle' });
    await expect(stage(page)).toHaveAttribute('data-painted');
    const back = stage(page).evaluate(
      (canvas) => new Promise((resolve) => canvas.addEventListener('contextrestored', () => resolve(true))),
    );
    await (await own.newBrowserCDPSession()).send('Browser.crashGpuProcess');
    expect(await back).toBe(true);
    const seen = (canvas: HTMLCanvasElement) => canvas.getContext('2d')?.getImageData(9, 9, 1, 1).data[3];
    await expect.poll(() => stage(page).evaluate(seen), { timeout: 10_000 }).toBe(255);
  } finally {
    await own.close();
  }
});

test('without WebGL the gradient stays and nothing breaks', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await watch(page, false);
  await page.goto('/en/style');
  await page.waitForTimeout(1000);
  await expect(page.locator('canvas[data-painted]')).toHaveCount(0);
  await expect(page.locator('[data-g="PLAIN"]').first()).toHaveCSS('background-image', /^radial-gradient/);
  expect(errors).toEqual([]);
});

test('after going back the chocolate moves again', async ({ page }) => {
  await page.goto('/en/style');
  await expect(stage(page)).toHaveAttribute('data-painted');
  await page.getByRole('link', { name: 'Back to cart' }).click();
  await expect(page).toHaveURL(/\/en$/);
  await page.goBack();
  await stage(page).scrollIntoViewIfNeeded(); // the browser returns to where the link was, below the stages
  await expect(stage(page)).toHaveAttribute('data-painted');
  expect(await moves(page)).toBe(true);
});
