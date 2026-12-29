import { expect, type Page, test } from '@playwright/test';

// One stage with its slab of glass: /style/stage

const paneOf = (page: Page) =>
  page.locator('.slab').evaluate((slab) => {
    const { backdropFilter, backgroundColor, borderTopWidth, boxShadow } = getComputedStyle(slab, '::before');
    return { backdropFilter, backgroundColor, borderTopWidth, boxShadow };
  });
const boxOf = async (page: Page, part: string) => {
  const box = await page.locator(part).boundingBox();
  if (!box) throw new Error(`${part} is not there`);
  return box;
};

test('who asks for less transparency gets a solid slab instead of glass', async ({ page, context }) => {
  await page.goto('/en/style/stage');
  expect((await paneOf(page)).backdropFilter).toContain('blur');
  const browser = await context.newCDPSession(page);
  const features = [{ name: 'prefers-reduced-transparency', value: 'reduce' }];
  await browser.send('Emulation.setEmulatedMedia', { features });
  expect(await paneOf(page)).toMatchObject({
    backdropFilter: 'none',
    backgroundColor: 'rgb(255, 250, 244)',
    borderTopWidth: '1px',
  });
});

test('in high contrast mode the slab is a plain box with a border', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/en/style/stage');
  await expect(page.locator('.slab')).toHaveCSS('border-top-width', '1px');
  expect((await paneOf(page)).boxShadow).toBe('none');
});

test('a photo with its own background fills what the slab leaves free and ends behind the glass', async ({ page }) => {
  await page.goto('/en/style/stage?photo=own');
  const [stage, photo, slab] = await Promise.all([
    boxOf(page, '.stage'),
    boxOf(page, '.piece-fill'),
    boxOf(page, '.slab'),
  ]);
  expect(photo).toMatchObject({ x: stage.x, y: stage.y });
  const isWide = (page.viewportSize()?.width ?? 0) >= 901;
  const behind = isWide ? photo.x + photo.width - slab.x : photo.y + photo.height - slab.y;
  expect(behind).toBeCloseTo(90, 0);
});

test('on a wide screen the piece stands in the middle of what the slab leaves free, in Arabic on the other side', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const language of ['en', 'ar']) {
    await page.goto(`/${language}/style/stage`);
    const [piece, slab] = await Promise.all([boxOf(page, '.piece'), boxOf(page, '.slab')]);
    const middle = language === 'en' ? slab.x / 2 : (slab.x + slab.width + 1440) / 2;
    expect(piece.x + piece.width / 2).toBeCloseTo(middle, 0);
  }
});

test('with very large text the stage grows with its slab, nothing is cut off', async ({ page, context }) => {
  const browser = await context.newCDPSession(page);
  await browser.send('Page.enable');
  await browser.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
  for (const [width, height] of [
    [360, 600],
    [901, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/ar/style/stage');
    const [stage, slab] = await Promise.all([boxOf(page, '.stage'), boxOf(page, '.slab')]);
    expect(slab.y).toBeGreaterThanOrEqual(0);
    expect(slab.y + slab.height).toBeLessThanOrEqual(stage.y + stage.height);
  }
});

test('phones take the photo of 960 px, not the next larger one', async ({ browser }) => {
  for (const [width, height, deviceScaleFactor, address] of [
    [390, 664, 3, '/en/style/stage'],
    [412, 780, 3.5, '/en/style/stage'],
    [844, 340, 3, '/en/style/stage'],
    [390, 664, 3, '/en/style/stage?photo=own'],
  ] as const) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    await page.goto(address);
    const photo = page.locator('.stage img');
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/\/960\.\w+$/);
    await page.close();
  }
});

test('without a photo there is only the still gradient, and the slab works', async ({ page }) => {
  await page.goto('/en/style/stage?photo=none');
  await expect(page.locator('.stage')).toHaveCSS('background-image', /^radial-gradient/);
  await expect(page.locator('canvas')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Continue as guest' })).toBeInViewport();
});

test('on a phone lying on its side the stage stays high enough and scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 340 });
  for (const address of ['/en/style/stage?photo=own', '/en/style/stage']) {
    await page.goto(address);
    expect((await boxOf(page, '.stage')).height).toBe(430);
  }
  const last = page.getByRole('button', { name: 'Continue as guest' });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});
