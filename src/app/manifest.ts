import type { MetadataRoute } from 'next';
import { BARS } from '@/lib/ground/colours';
import { getSettings } from '@/server/queries/settings';

// Without this line Next.js builds the file once, without a database, and the name could never change
export const dynamic = 'force-dynamic';

/** What a phone needs to put the shop on its home screen. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { nameEn } = await getSettings();
  return {
    name: nameEn,
    short_name: nameEn,
    start_url: '/',
    display: 'standalone',
    background_color: BARS.light,
    theme_color: BARS.light,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
