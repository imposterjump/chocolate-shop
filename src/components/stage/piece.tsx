import { Photo } from '@/components/ui/photo';
import type { PhotoInfo } from '@/lib/photo';

type Props = { photo: PhotoInfo; alt: string; first?: boolean };

// On phones everything is a little larger than it says here: so that they take the file of 960 px. That is sharp enough,
// more than two pixels for each point, with less than half the data and a third of the memory (NFR-PRF-04)
const PHONE = '(max-width: 599px) 250px';
const SIZES = `${PHONE}, min(74vh, 70vw)`;

/** The chocolate. It stands still, only its ground moves. A photo with its own background fills what the slab leaves. */
export function Piece({ photo, alt, first }: Props) {
  return photo.isCutout ? (
    <div data-piece className="piece">
      <Photo photo={photo} alt={alt} sizes={SIZES} first={first} />
    </div>
  ) : (
    <div className="piece-fill">
      <Photo photo={photo} alt={alt} sizes={`${PHONE}, 100vw`} first={first} />
    </div>
  );
}
