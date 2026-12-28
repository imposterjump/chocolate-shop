import { rm } from 'node:fs/promises';
import sharp from 'sharp';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import pictureOfShop from '@/app/[locale]/(shop)/opengraph-image';
import type { Ground } from '@/generated/prisma/enums';
import { env } from '@/lib/env';
import { db } from '@/server/db';
import { savePhoto } from '@/server/services/photos';
import { sharePicture } from '@/server/share-picture';
import { storage } from '@/server/storage';

const cleanUp = async () => {
  await db.product.deleteMany();
  await db.productImage.deleteMany();
};
beforeAll(cleanUp); // what an interrupted run has left
afterAll(async () => {
  await rm(env.UPLOADS_DIR, { recursive: true, force: true });
  await cleanUp();
  await db.$disconnect();
});

/** The size of the picture, and the colour of three spots: top corner, middle, foot. */
async function look(answer: Response) {
  const picture = sharp(await answer.arrayBuffer());
  const { width, height, format } = await picture.metadata();
  const pixels = await picture.raw().toBuffer();
  const at = (x: number, y: number) => [...pixels.subarray((y * 1200 + x) * 3, (y * 1200 + x) * 3 + 3)];
  return { size: `${width} × ${height} ${format}`, corner: at(4, 4), middle: at(600, 315), foot: at(600, 610) };
}
const near = ([r = 0, g = 0, b = 0]: number[]) => [r, g, b].map((n) => expect.closeTo(n, -1.3)); // within 10
const BROWN = [90, 48, 24];

/** A brown photo with its own background. */
async function brownPhoto() {
  const file = sharp({ create: { width: 700, height: 500, channels: 3, background: '#5a3018' } }).jpeg();
  const saved = await savePhoto(db, await file.toBuffer());
  if (!saved.ok) throw new Error(`refused: ${saved.error.field}`);
  return saved.data;
}

/** A brown box, wide and without background, as the chocolates on the stage. */
async function brownBox() {
  const box = '<rect x="100" y="300" width="800" height="400" fill="#5a3018"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000">${box}</svg>`;
  const saved = await savePhoto(db, await sharp(Buffer.from(svg)).png().toBuffer());
  if (!saved.ok) throw new Error(`refused: ${saved.error.field}`);
  return saved.data;
}

test('without a photo only the ground is shown, always the bright one', async () => {
  const { size, corner, middle } = await look(await sharePicture('RASPBERRY'));
  expect(size).toBe('1200 × 630 jpeg');
  expect(corner).toEqual(near([255, 250, 246])); // GROUNDS.light
  expect(middle).not.toEqual(near(corner));
  expect((await look(await sharePicture('PISTACHIO'))).middle).not.toEqual(near(middle));
});

test('a small photo with its own background fills the picture', async () => {
  const { size, corner, middle, foot } = await look(await sharePicture('PLAIN', await brownPhoto()));
  expect(size).toBe('1200 × 630 jpeg');
  for (const colour of [corner, middle, foot]) expect(colour).toEqual(near(BROWN));
});

test('a cut-out stands in the middle of its ground and is not cut off', async () => {
  const { corner, middle, foot } = await look(await sharePicture('PLAIN', await brownBox()));
  expect(middle).toEqual(near(BROWN));
  for (const colour of [corner, foot]) expect(colour).not.toEqual(near(BROWN));
});

test('many at once wait for one drawing, and one that failed is tried again', async () => {
  const photo = await brownPhoto();
  const read = vi.spyOn(storage, 'get').mockResolvedValueOnce(null);
  await expect(sharePicture('PLAIN', photo)).rejects.toThrow('is missing');
  read.mockClear();
  const answers = await Promise.all(Array.from({ length: 10 }, () => sharePicture('PLAIN', photo)));
  for (const answer of answers) expect((await look(answer)).middle).toEqual(near(BROWN));
  expect(read).toHaveBeenCalledTimes(1);
  read.mockRestore();
});

test('the shop itself is shared with the first box of the landing page', async () => {
  expect((await look(await pictureOfShop())).middle).toEqual((await look(await sharePicture('PLAIN'))).middle);

  const add = (place: number, ground: Ground, photo?: { id: string }) =>
    db.product.create({
      data: {
        slug: `place-${place}`,
        nameEn: 'Box',
        nameAr: 'علبة',
        descriptionEn: '',
        descriptionAr: '',
        priceFils: 16500,
        stock: 5,
        isVisible: true,
        stagePosition: place,
        ground,
        images: photo && { connect: { id: photo.id } },
      },
    });
  const box = await brownBox();
  await add(1, 'PISTACHIO'); // no photo yet, so it does not take its turn
  await add(2, 'RASPBERRY', box);
  expect(await look(await pictureOfShop())).toEqual(await look(await sharePicture('RASPBERRY', box)));
});
