import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import robots from '@/app/robots';
import { ProductData } from '@/components/shop/item/product-data';

const env = vi.hoisted(() => ({ APP_ENV: 'production', APP_URL: 'https://shop.example' }));
vi.mock('@/lib/env', () => ({ env }));

const photo = { key: 'products/a', width: 2000, height: 2000, blurDataUrl: '', isCutout: true };
const read = (html: string) => JSON.parse(html.slice(html.indexOf('>') + 1, html.lastIndexOf('</script>')));

test('search engines read name, photo, price and whether it can be ordered', () => {
  const box = { name: 'علبة الورد', text: 'Raspberry & rose', photos: [photo], fils: 15525 };
  expect(read(renderToStaticMarkup(ProductData({ ...box, canBeOrdered: true })))).toEqual({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'علبة الورد',
    description: 'Raspberry & rose',
    image: ['https://shop.example/media/products/a/1600.avif'],
    offers: {
      '@type': 'Offer',
      price: '155.25',
      priceCurrency: 'AED',
      availability: 'https://schema.org/InStock',
    },
  });
  expect(renderToStaticMarkup(ProductData({ ...box, canBeOrdered: false }))).toContain('OutOfStock');
});

test('a name with </script> cannot end the data and begin a program', () => {
  const name = 'Box</script><script>alert(1)</script><!--';
  const html = renderToStaticMarkup(ProductData({ name, text: '', photos: [], fils: 100, canBeOrdered: true }));
  expect(html.match(/<\/?script|<!--/g)).toEqual(['<script', '</script']);
  expect(read(html).name).toBe(name);
});

test('only the real shop lets search engines in, and never where people order or work', () => {
  const { rules, sitemap } = robots();
  expect(sitemap).toBe('https://shop.example/sitemap.xml');
  expect(rules).toMatchObject({ userAgent: '*' });
  const closed = [rules].flat().flatMap(({ disallow = [] }) => disallow);
  for (const page of ['/en/admin', '/ar/admin', '/en/cart', '/ar/sign-in', '/ar/account', '/api/']) {
    expect(closed).toContain(page);
  }
  for (const page of [
    '/en',
    '/ar/checkout',
    '/en/orders',
    '/en/orders/x',
    '/ar/shop/the-rose-box',
    '/en/about',
    '/media/products/a/1600.avif',
  ]) {
    expect(closed.some((start) => page.startsWith(start))).toBe(false);
  }

  env.APP_ENV = 'staging';
  expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
});
