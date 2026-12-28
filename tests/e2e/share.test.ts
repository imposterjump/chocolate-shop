import { expect, test } from '@playwright/test';
import sharp from 'sharp';

// What the shop looks like outside of its own pages: in a tab, on a home screen, in a message

test('there is an icon for every kind of device', async ({ page, request }) => {
  await page.goto('/en');
  const icons = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  await expect(icons).toHaveCount(3);
  for (const icon of await icons.all()) {
    const answer = await request.get((await icon.getAttribute('href')) ?? '');
    expect(answer.headers()['content-type']).toBe(await icon.getAttribute('type'));
  }
  // An .ico is a list, its first picture begins after 22 bytes
  const small = await (await request.get('/favicon.ico')).body();
  expect(await sharp(small.subarray(22)).metadata()).toMatchObject({ width: 32, height: 32 });
});

test('on a home screen the shop has its name and an icon that is not cut off', async ({ page, request }) => {
  await page.goto('/ar');
  const manifest = await (
    await request.get((await page.locator('link[rel=manifest]').getAttribute('href')) ?? '')
  ).json();
  expect(manifest).toMatchObject({ name: 'LAYL', display: 'standalone', start_url: '/' });
  for (const { src, sizes } of manifest.icons) {
    const { width, height } = await sharp(await (await request.get(src)).body()).metadata();
    expect(`${width}x${height}`).toBe(sizes);
  }
});

for (const [address, title] of [
  ['/en', 'LAYL: Handmade chocolate, delivered'],
  ['/en/shop/the-rose-box', 'The Rose Box · LAYL'],
  ['/ar/shop/raspberry-and-rose', 'توت وورد · ليل'],
  ['/en/shop/nothing', 'This page does not exist · LAYL'],
] as const) {
  test(`a link to ${address} is shared with a picture and its title`, async ({ page, request }) => {
    await page.goto(address);
    const meta = (name: string) => page.locator(`meta[property="og:${name}"]`).getAttribute('content');
    expect(await meta('title')).toBe(title);
    const answer = await request.get(new URL((await meta('image')) ?? '').pathname);
    const { format, width, height } = await sharp(await answer.body()).metadata();
    expect({ format, width, height }).toEqual({ format: 'jpeg', width: 1200, height: 630 });
    expect((await answer.body()).length).toBeLessThan(300_000); // WhatsApp leaves out what is larger
  });
}

test('there is no picture of a chocolate that does not exist', async ({ page, request }) => {
  await page.goto('/en/shop/the-rose-box');
  const picture = await page.locator('meta[property="og:image"]').getAttribute('content');
  const { pathname } = new URL(picture ?? '');
  expect((await request.get(pathname.replace('the-rose-box', 'nothing'))).status()).toBe(404);
});
