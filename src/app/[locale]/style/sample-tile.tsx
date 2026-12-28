'use client';

import { useState } from 'react';
import { Travels } from '@/components/stage/travels';
import { Photo } from '@/components/ui/photo';
import { Link } from '@/i18n/navigation';
import type { PhotoInfo } from '@/lib/photo';

export function SampleTile({ photo }: { photo: PhotoInfo }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Link href="/style/stage" onClick={() => setPressed(true)} className="size-40 bg-tile">
      <Travels slug={pressed ? 'sample' : undefined}>
        <Photo photo={photo} alt="Stage" sizes="160px" />
      </Travels>
    </Link>
  );
}
