import type { PhotoInfo } from '@/lib/photo';
import { Photo } from './photo';

/** The small picture beside a name. Without a photo its square stays empty. */
export const Thumb = ({ photo }: { photo?: PhotoInfo }) => (
  <span className="thumb">{photo && <Photo photo={photo} alt="" sizes="64px" />}</span>
);
