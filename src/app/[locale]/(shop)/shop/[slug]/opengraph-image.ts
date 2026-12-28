import { getItem } from '@/server/queries/shop';
import { sharePicture } from '@/server/share-picture';

export const dynamic = 'force-dynamic';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/jpeg';

export default async function SharePicture({ params }: { params: Promise<{ slug: string }> }) {
  const item = await getItem((await params).slug);
  return item ? sharePicture(item.ground, item.images[0]) : new Response(null, { status: 404 });
}
