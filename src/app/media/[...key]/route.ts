import { storage } from '@/server/storage';

/** A photo never changes: a new one gets a new address. So the browser may keep it for a year. */
export async function GET(_request: Request, { params }: RouteContext<'/media/[...key]'>) {
  const photo = await storage.get((await params).key.join('/'));
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo, {
    headers: {
      'Content-Type': 'image/avif',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
