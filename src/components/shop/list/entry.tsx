'use client';

import { type ReactNode, useState } from 'react';
import { Travels } from '@/components/stage/travels';
import { Photo } from '@/components/ui/photo';
import type { Ground } from '@/generated/prisma/enums';
import { Link } from '@/i18n/navigation';
import type { PhotoInfo } from '@/lib/photo';

type Props = {
  slug: string;
  name: string;
  ground: Ground;
  photo?: PhotoInfo;
  alt: string;
  isSoldOut: boolean;
  /** Seen before anything is scrolled */
  isFirst: boolean;
  /** One sentence, what is to be said about it, the price, and what fills the cart */
  children: ReactNode;
};

/** One chocolate of the list. The whole row leads to it, except for what fills the cart (FR-LST-01, 02). */
export function Entry({ slug, name, ground, photo, alt, isSoldOut, isFirst, children }: Props) {
  const [leaves, setLeaves] = useState(false);
  return (
    <li data-sold-out={isSoldOut || undefined}>
      <div data-g={ground} className="ground-gradient">
        {photo && (
          <Travels slug={leaves ? slug : undefined}>
            <div>
              <Photo photo={photo} alt={alt} sizes="(max-width: 900px) 145px, 17vw" first={isFirst} />
            </div>
          </Travels>
        )}
      </div>
      <div>
        <h2 className="display">
          <Link href={`/shop/${slug}`} onNavigate={() => setLeaves(true)}>
            {name}
          </Link>
        </h2>
        {children}
      </div>
    </li>
  );
}
