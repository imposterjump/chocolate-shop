import 'server-only';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import type { ProductImage } from '@/generated/prisma/client';
import { inTurns } from '@/lib/in-turns';
import { UPLOAD_MAX_BYTES } from '@/lib/limits';
import { photoWidths } from '@/lib/photo';
import { fail, ok, type Result } from '@/lib/result';
import type { Db } from '../db';
import { storage } from '../storage';

export type PhotoRow = ProductImage;

// The shop does not wait while photos come in: one processor core for each, and two at a time, whoever sends them. Node.js
// has four threads for slow work, and every page needs one to be compressed
sharp.concurrency(1);
const inTurn = inTurns(2);

const open = (file: Buffer) => sharp(file, { limitInputPixels: 50_000_000, failOn: 'error' });

/** Checks a picture, writes it in all its sizes and remembers it. It belongs to no item yet, that happens on "Save". */
export async function savePhoto(db: Db, file: Buffer): Promise<Result<PhotoRow>> {
  if (file.length > UPLOAD_MAX_BYTES) return fail({ code: 'VALIDATION', field: 'size' });
  const photo = await inTurn(() => prepare(file)).catch(() => null); // sharp throws when the file is no picture
  if (!photo) return fail({ code: 'VALIDATION', field: 'file' });

  const { sizes, ...facts } = photo;
  const id = randomBytes(12).toString('hex');
  const key = `products/${id}`;
  try {
    for (const { data, info } of sizes) await storage.put(`${key}/${info.width}.avif`, data, 'image/avif');
    return ok(await db.productImage.create({ data: { id, key, ...facts } }));
  } catch (error) {
    await storage.remove(key);
    throw error;
  }
}

async function prepare(file: Buffer) {
  const { format, pages = 1, autoOrient } = await open(file).metadata();
  if (!['jpeg', 'png', 'webp'].includes(format) || pages > 1) return null;

  // An alpha channel alone is not enough, it can be fully opaque.
  const isCutout = !(await open(file).stats()).isOpaque;
  // No page could show it, and at full width it would take more than 1 GB of memory
  if (!isCutout && autoOrient.height > 3 * autoOrient.width) return null;
  const picture = isCutout ? await frameCutout(file) : file;

  const sizes = [];
  for (const width of photoWidths(isCutout ? FRAME : autoOrient.width)) {
    const avif = open(picture).autoOrient().resize(width).avif({ quality: 65, effort: 3 }); // 4 is five times the work
    sizes.push(await avif.toBuffer({ resolveWithObject: true }));
  }
  const blurred = await open(picture).autoOrient().resize(16, 16, { fit: 'inside' }).webp({ quality: 50 }).toBuffer();

  const largest = sizes.at(-1)?.info;
  if (!largest) return null;
  return {
    sizes,
    isCutout,
    width: largest.width,
    height: largest.height,
    blurDataUrl: `data:image/webp;base64,${blurred.toString('base64')}`,
  };
}

// Photos of one shop come from different days and people. In this frame every cut-out has the same optical size and
// stands on the same line, so the shop looks calm and the owner never has to crop anything.
const FRAME = 1600; // the side of the square, all others are shares of it
const WIDEST = 0.78;
const TALLEST = 0.66;
const AREA = 0.36; // filled by the box around the solid part
const FOOT = 0.77; // how far down it stands

// Lets a wide shadow run out before the edge, otherwise it ends in a hard line. The solid part always lies further inside.
const SOFT_EDGE = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME}" height="${FRAME}">
    <filter id="soft"><feGaussianBlur stdDeviation="24"/></filter>
    <rect x="5%" y="5%" width="90%" height="90%" filter="url(#soft)"/>
  </svg>`,
);

async function frameCutout(file: Buffer) {
  const upright = open(file).autoOrient().ensureAlpha().png();
  const { data, info } = await upright.toBuffer({ resolveWithObject: true });

  // Only the solid part decides size and place. The soft shadow around it is kept but does not count.
  // sharp's own trim() is no help: it runs before the alpha channel is extracted, and it cuts soft shadows.
  const alpha = await sharp(data).extractChannel('alpha').raw().toBuffer();
  let [x0, y0, x1, y1] = [info.width, info.height, -1, -1];
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if ((alpha[y * info.width + x] ?? 0) <= 215) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) throw new Error('There is nothing solid in this picture');

  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const scale = FRAME * Math.min(WIDEST / w, TALLEST / h, Math.sqrt(AREA / (w * h)));
  const [fullW, fullH] = [Math.round(info.width * scale), Math.round(info.height * scale)];
  const left = Math.round(FRAME / 2 - (x0 + w / 2) * scale);
  const top = Math.round(FRAME * FOOT - (y1 + 1) * scale);

  // Cut away what would fall outside the frame, then place the rest.
  const cut = { left: Math.max(0, -left), top: Math.max(0, -top) };
  const width = Math.min(fullW - cut.left, FRAME - Math.max(0, left));
  const height = Math.min(fullH - cut.top, FRAME - Math.max(0, top));
  const piece = await sharp(data)
    .resize(fullW, fullH)
    .extract({ ...cut, width, height })
    .toBuffer();
  return sharp({ create: { width: FRAME, height: FRAME, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: piece, left: Math.max(0, left), top: Math.max(0, top) },
      { input: SOFT_EDGE, blend: 'dest-in' },
    ])
    .png()
    .toBuffer();
}
