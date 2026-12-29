'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Ground } from '@/components/stage/ground';
import { Travels } from '@/components/stage/travels';
import { Photo } from '@/components/ui/photo';
import type { Ground as Colour } from '@/generated/prisma/enums';
import { Link } from '@/i18n/navigation';
import type { PhotoInfo } from '@/lib/photo';

type Props = {
  slug: string;
  name: string;
  ground: Colour;
  photo?: PhotoInfo;
  alt: string;
  isSoldOut: boolean;
  /** The price and what is to be said about it */
  children: ReactNode;
};

/** One chocolate of the grid, the whole tile is its link. It stands still until somebody reaches it (FR-HOM-04, 05). */
export function Tile({ slug, name, ground, photo, alt, isSoldOut, children }: Props) {
  const ref = useRef<HTMLLIElement>(null);
  const [isReached, setReached] = useState(false);
  const [leaves, setLeaves] = useState(false);

  // Nothing hovers on a touch screen: there it is the row in the middle of the screen
  useEffect(() => {
    if (!ref.current || matchMedia('(hover: hover)').matches) return;
    const middle = new IntersectionObserver((seen) => setReached(seen.at(-1)?.isIntersecting === true), {
      rootMargin: '-50% 0px',
    });
    middle.observe(ref.current);
    return () => middle.disconnect();
  }, []);

  const flows = photo?.isCutout && !isSoldOut;
  const reach = ({ pointerType }: { pointerType?: string }) => pointerType !== 'touch' && setReached(true);
  const leave = ({ pointerType }: { pointerType?: string }) => pointerType !== 'touch' && setReached(false);

  return (
    <li
      ref={ref}
      data-g={ground}
      data-live={(flows && isReached) || undefined}
      data-sold-out={isSoldOut || undefined}
      className={photo ? 'tile' : 'tile ground-gradient'}
    >
      {flows && <Ground ground={ground} pitch={0.6} live={isReached} />}
      {photo && (
        <Travels slug={leaves ? slug : undefined}>
          <div data-piece className={photo.isCutout ? 'tile-piece' : 'tile-photo'}>
            <Photo photo={photo} alt={alt} sizes="(max-width: 900px) 53vw, 35vw" />
          </div>
        </Travels>
      )}
      <h3 className="display">
        <Link
          href={`/shop/${slug}`}
          onNavigate={() => setLeaves(true)}
          onPointerEnter={reach}
          onPointerLeave={leave}
          onFocus={() => setReached(true)}
          onBlur={() => setReached(false)}
        >
          {name}
        </Link>
      </h3>
      {children}
    </li>
  );
}
