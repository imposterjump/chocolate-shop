/** What a page needs of a photo. Its files are /media/<key>/<width>.webp */
export type PhotoInfo = { key: string; width: number; height: number; blurDataUrl: string; isCutout: boolean };

/**
 * The widths in which a photo exists, from its own width. The upload writes them and the page offers them to the
 * browser, so both must agree. Never wider than the original, and a very small one is kept as it is.
 */
export function photoWidths(width: number) {
  const widths = [480, 960, 1600, 2400].filter((w) => w <= width);
  return widths.length > 0 ? widths : [width];
}
