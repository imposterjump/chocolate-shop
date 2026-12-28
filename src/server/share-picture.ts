import 'server-only';
import { buffer } from 'node:stream/consumers';
import sharp from 'sharp';
import type { Ground } from '@/generated/prisma/enums';
import { GROUNDS } from '@/lib/ground/colours';
import { type PhotoInfo, photoWidths } from '@/lib/photo';
import { storage } from './storage';

/**
 * Drawing one takes longer than a whole page, and anybody can ask for it, also many at the same moment. So each one is
 * drawn only once: who asks meanwhile waits for the same drawing.
 */
const drawn = new Map<string, ReturnType<typeof draw>>();

/** The picture that a messenger shows beside a shared link: a chocolate on its ground, always the bright one. */
export async function sharePicture(ground: Ground, photo?: PhotoInfo) {
  const name = `${ground} ${photo?.key}`;
  let picture = drawn.get(name);
  if (!picture) {
    picture = draw(ground, photo);
    drawn.set(name, picture);
    picture.catch(() => drawn.delete(name)); // the next one who asks tries again
  }
  return new Response(await picture, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' },
  });
}

async function draw(ground: Ground, photo?: PhotoInfo) {
  const [folds, , , distance] = GROUNDS.light[ground];
  // The still gradient of the stage, see ground-gradient in stage.css
  const gradient = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <radialGradient id="g" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(600 390) scale(1080 441)">
      <stop stop-color="${folds}"/><stop offset=".75" stop-color="${distance}"/>
    </radialGradient>
    <rect width="100%" height="100%" fill="url(#g)"/>
  </svg>`;
  const input = photo && (await readPiece(photo));
  return sharp(Buffer.from(gradient))
    .composite(input ? [{ input }] : [])
    .jpeg({ quality: 84 })
    .toBuffer();
}

/** A cut-out is square and a little larger than the picture: only the room around the chocolate is cut off. */
async function readPiece({ key, width, isCutout }: PhotoInfo) {
  const wanted = isCutout ? 760 : 1200;
  const widths = photoWidths(width);
  const file = await storage.get(`${key}/${widths.find((width) => width >= wanted) ?? widths.at(-1)}.avif`);
  if (!file) throw new Error(`The photo ${key} is missing`);
  return sharp(await buffer(file.body))
    .resize(wanted, 630)
    .png() // without a word it would become AVIF again, which takes five times as long
    .toBuffer();
}
