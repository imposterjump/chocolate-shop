import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 901, 'The same on every device');
});

test('a copy that is not the real shop is hidden from search engines', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toMatch(/^User-Agent: \*\nDisallow: \/\n/);
});

test('the sitemap names every public page in both languages, and each one exists', async ({ request, baseURL }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const pages = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address = '']) => new URL(address));
  expect(pages).toHaveLength(2 * (6 + 6)); // home, Shop, about, three legal pages and six chocolates
  for (const { origin, pathname } of pages) {
    expect(origin).toBe(baseURL);
    expect((await request.get(pathname)).status()).toBe(200);
  }
  expect(xml).toMatch(/the-rose-box<\/loc>\s*<lastmod>\d{4}-/);
});

test('a page has one address, a title, a description and its other language', async ({ page, baseURL }) => {
  for (const path of ['', '/shop', '/shop/the-rose-box', '/about', '/terms']) {
    const answer = await page.goto(`/en${path}?utm_source=x`);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${baseURL}/en${path}`);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /\w{3}/);
    const links = answer?.headers().link;
    expect(links).toContain(`<${baseURL}/ar${path}>; rel="alternate"; hreflang="ar"`);
    expect(links).toContain(`hreflang="x-default"`);
  }
});

test('the page of a chocolate carries its price for search engines', async ({ page }) => {
  await page.goto('/en/shop/pistachio-and-orange-blossom');
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(data).toMatchObject({
    name: 'Pistachio and orange blossom',
    offers: { price: '135.00', priceCurrency: 'AED', availability: 'https://schema.org/InStock' },
  });
  expect((await page.request.get(data.image[0])).status()).toBe(200);
});
