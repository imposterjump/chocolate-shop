// Tested on 2026-12-27 with sharp 0.35.6 on all eleven sample chocolates (0.4 to 0.6 seconds each).
// P0-08 moves its two functions into src/server/services/photos.ts. From then on that file is the only source of truth.
//
// Photos of the same shop come from different days and people. This puts every cut-out into the same square frame:
// the same optical size, standing on the same line. So the menu looks calm and the owner never has to crop anything.
import sharp from 'sharp';

/** true = the photo has a transparent background. An alpha channel alone is not enough, it can be fully opaque. */
export const isCutout = async (input) => !(await sharp(input).stats()).isOpaque;

/** width: widest allowed part, area: share of the frame that the solid part's box fills, foot: height of the line it stands on. */
export async function frameCutout(input, size = 1600, { width = 0.78, area = 0.36, foot = 0.77 } = {}) {
  const { data, info } = await sharp(input).rotate().ensureAlpha().png().toBuffer({ resolveWithObject: true });

  // Only the solid part decides size and place. The soft shadow around it is kept, but does not count.
  // sharp's own trim() is no help here: it runs before the alpha channel is extracted, and it cuts soft shadows.
  const alpha = await sharp(data).extractChannel('alpha').raw().toBuffer();
  let [x0, y0, x1, y1] = [info.width, info.height, -1, -1];
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (alpha[y * info.width + x] > 215) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  if (x1 < 0) throw new Error('EMPTY_CUTOUT'); // nothing solid in the picture: tell the owner to upload another one

  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const k = Math.min((size * width) / w, Math.sqrt((area * size * size) / (w * h)));
  const [fullW, fullH] = [Math.round(info.width * k), Math.round(info.height * k)];
  const left = Math.round(size / 2 - (x0 + w / 2) * k);
  const top = Math.round(size * foot - (y1 + 1) * k);

  // Cut away whatever would fall outside the frame, then place the rest.
  const cut = { left: Math.max(0, -left), top: Math.max(0, -top) };
  cut.width = Math.min(fullW - cut.left, size - Math.max(0, left));
  cut.height = Math.min(fullH - cut.top, size - Math.max(0, top));
  const piece = await sharp(data).resize(fullW, fullH).extract(cut).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: piece, left: Math.max(0, left), top: Math.max(0, top) }]);
}
