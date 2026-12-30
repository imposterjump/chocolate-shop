import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { env } from '@/lib/env';
import { getShop } from '@/server/queries/shop';

export const dynamic = 'force-dynamic';

/** Every page that a search engine may show, in both languages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const shop = await getShop();
  const pages = [
    ...['', '/shop', '/about', '/refunds', '/privacy', '/terms'].map((path) => ({ path, lastModified: undefined })),
    ...shop.map(({ slug, updatedAt }) => ({ path: `/shop/${slug}`, lastModified: updatedAt })),
  ];
  return routing.locales.flatMap((locale) =>
    pages.map(({ path, lastModified }) => ({ url: `${env.APP_URL}/${locale}${path}`, lastModified })),
  );
}
