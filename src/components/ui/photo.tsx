'use client';

import { type PhotoInfo, photoWidths } from '@/lib/photo';

type Props = { photo: PhotoInfo; alt: string; sizes: string; first?: boolean };

/** Fills the box around it. A photo that does not arrive disappears, and the ground behind it stays. */
export function Photo({ photo, alt, sizes, first }: Props) {
  const widths = photoWidths(photo.width);
  const address = (width: number) => `/media/${photo.key}/${width}.avif`;

  return (
    <img
      key={photo.key} // another photo gets its own chance
      // It may have failed before React was there, then onError never comes
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) img.hidden = true;
      }}
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
      alt={alt}
      width={photo.width}
      height={photo.height}
      loading={first ? 'eager' : 'lazy'}
      fetchPriority={first ? 'high' : 'auto'}
      decoding="async"
      sizes={sizes}
      srcSet={widths.map((width) => `${address(width)} ${width}w`).join(', ')}
      src={address(widths[1] ?? widths[0] ?? photo.width)}
      className={`size-full ${photo.isCutout ? 'object-contain' : 'bg-center bg-cover object-cover'}`}
      // Only behind a photo that covers it: a cut-out would show it through for ever
      style={photo.isCutout ? undefined : { backgroundImage: `url(${photo.blurDataUrl})` }}
    />
  );
}
