import { Photo } from '@/components/ui/photo';
import type { PhotoInfo } from '@/lib/photo';

type Props = { photo: PhotoInfo; alt: string; first?: boolean };

/** How large a photo is on a stage. On phones it says a little less: so that they take the file of 960 px (NFR-PRF-04) */
export const sizesOf = ({ isCutout }: PhotoInfo) =>
  `(max-width: 599px) 250px, ${isCutout ? 'min(74vh, 70vw)' : '100vw'}`;

/** The chocolate. It stands still, only its ground moves. A photo with its own background fills what the slab leaves. */
export function Piece({ photo, alt, first }: Props) {
  return (
    <div data-piece={photo.isCutout || undefined} className={photo.isCutout ? 'piece' : 'piece-fill'}>
      <Photo photo={photo} alt={alt} sizes={sizesOf(photo)} first={first} />
    </div>
  );
}
