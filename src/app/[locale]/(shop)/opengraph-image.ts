import { getShop } from '@/server/queries/shop';
import { pickBoxes } from '@/server/rules/shop';
import { sharePicture } from '@/server/share-picture';

export const dynamic = 'force-dynamic';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/jpeg';

/** For every page of the shop without a picture of its own: the first box of the landing page. */
export default async function SharePicture() {
  const [first] = pickBoxes(await getShop());
  return sharePicture(first?.ground ?? 'PLAIN', first?.images[0]);
}
