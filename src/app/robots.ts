import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { env } from '@/lib/env';

// Without this line Next.js builds the file once, without settings, and search engines would stay locked out for ever
export const dynamic = 'force-dynamic';

const PRIVATE = ['admin', 'account', 'sign-in', 'cart', 'checkout', 'orders', 'track'];

/** Search engines find the shop only where it is really open. A copy for trying things out stays unknown. */
export default function robots(): MetadataRoute.Robots {
  if (env.APP_ENV !== 'production') return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: {
      userAgent: '*',
      disallow: ['/api/', ...routing.locales.flatMap((locale) => PRIVATE.map((page) => `/${locale}/${page}`))],
    },
    sitemap: `${env.APP_URL}/sitemap.xml`,
  };
}
