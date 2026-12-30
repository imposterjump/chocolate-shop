import { closeSync, openSync } from 'node:fs';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { afterAll, expect, test } from 'vitest';
import { GET } from '@/app/media/[...key]/route';
import { env } from '@/lib/env';
import { UPLOAD_MAX_BYTES } from '@/lib/limits';
import { type Db, db } from '@/server/db';
import { savePhoto } from '@/server/services/photos';
import { storage } from '@/server/storage';

afterAll(async () => {
  await rm(env.UPLOADS_DIR, { recursive: true, force: true });
  await db.productImage.deleteMany();
  await db.$disconnect();
});

// All test pictures are made here, so there are none in the repository.
const draw = (width: number, height: number, shapes = '') =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shapes}</svg>`));
const box = '<rect x="200" y="300" width="600" height="320" fill="#5a3018"/>';
const softShadow = '<ellipse cx="500" cy="640" rx="330" ry="60" fill="#000" fill-opacity=".4"/>';
const brown = { create: { width: 1000, height: 600, channels: 3 as const, background: '#5a3018' } };
const noise = { create: { ...brown.create, noise: { type: 'gaussian' as const, mean: 128, sigma: 90 } } }; // large files

const ask = (key: string) => GET(new Request('http://shop'), { params: Promise.resolve({ key: key.split('/') }) });
const read = async (key: string) => Buffer.from(await (await ask(key)).arrayBuffer());

async function saved(file: Buffer) {
  const result = await savePhoto(db, file);
  if (!result.ok) throw new Error(`refused: ${result.error.field}`);
  return result.data;
}

/** The box around everything solid, as shares of the picture. */
async function solidPart(file: Buffer) {
  const { data, info } = await sharp(file).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  const columns: number[] = [];
  const rows: number[] = [];
  data.forEach((alpha, i) => {
    if (alpha <= 215) return;
    columns.push(i % info.width);
    rows.push(Math.floor(i / info.width));
  });
  const edge = (list: number[], pick: 'min' | 'max') => list.reduce((a, b) => Math[pick](a, b));
  return {
    width: (edge(columns, 'max') - edge(columns, 'min') + 1) / info.width,
    middle: (edge(columns, 'max') + edge(columns, 'min') + 1) / 2 / info.width,
    height: (edge(rows, 'max') - edge(rows, 'min') + 1) / info.height,
    foot: (edge(rows, 'max') + 1) / info.height,
  };
}

test('a cut-out is framed: same width, in the middle, standing on the same line', async () => {
  const photo = await saved(
    await draw(1200, 900, softShadow + box)
      .png()
      .toBuffer(),
  );
  expect(photo).toMatchObject({ isCutout: true, width: 1600, height: 1600, productId: null });

  for (const width of [480, 960, 1600]) {
    const file = await read(`${photo.key}/${width}.avif`);
    expect(await sharp(file).metadata()).toMatchObject({ compression: 'av1', width, height: width, hasAlpha: true });
    const solid = await solidPart(file);
    expect(Math.abs(solid.width - 0.78)).toBeLessThan(0.01);
    expect(Math.abs(solid.middle - 0.5)).toBeLessThan(0.01);
    expect(Math.abs(solid.foot - 0.77)).toBeLessThan(0.01);
  }
});

test.each([
  ['a flat box', 600, 320, { width: 0.78 }],
  ['a single piece', 500, 500, { width: 0.6, height: 0.6 }],
  ['an upright pack', 300, 900, { height: 0.66 }],
])('%s gets its size in the frame and keeps its top', async (_name, width, height, size) => {
  const shape = `<rect x="10" y="40" width="${width}" height="${height}" fill="#5a3018"/>`;
  const photo = await saved(
    await draw(width + 20, height + 80, shape)
      .png()
      .toBuffer(),
  );
  const solid = await solidPart(await read(`${photo.key}/960.avif`));
  for (const [side, share] of Object.entries({ ...size, foot: 0.77 })) {
    expect(Math.abs(solid[side as keyof typeof solid] - share), side).toBeLessThan(0.01);
  }
});

test('a wide shadow runs out before the edge of the frame', async () => {
  const wide = '<ellipse cx="600" cy="620" rx="590" ry="270" fill="#000" fill-opacity=".5"/>';
  const photo = await saved(
    await draw(1200, 900, wide + box)
      .png()
      .toBuffer(),
  );
  const file = await read(`${photo.key}/960.avif`);
  const alpha = await sharp(file).extractChannel('alpha').raw().toBuffer();
  const edge = alpha.filter((_, i) => i % 960 === 0 || i % 960 === 959 || i < 960 || i >= 959 * 960);
  expect(Math.max(...edge)).toBeLessThanOrEqual(3); // of 255
});

test('a normal photo keeps its shape and is never enlarged', async () => {
  const photo = await saved(await sharp(brown).jpeg().toBuffer());
  expect(photo).toMatchObject({ isCutout: false, width: 960, height: 576 });
  expect((await ask(`${photo.key}/480.avif`)).status).toBe(200);
  expect((await ask(`${photo.key}/1600.avif`)).status).toBe(404);
});

test('an alpha channel without anything transparent is a normal photo', async () => {
  const photo = await saved(await sharp(brown).ensureAlpha().png().toBuffer());
  expect(photo).toMatchObject({ isCutout: false, width: 960 });
});

test('an upright phone photo is turned, and a small one keeps its own width', async () => {
  const lying = sharp({ create: { ...brown.create, width: 400, height: 300 } });
  const photo = await saved(await lying.withMetadata({ orientation: 6 }).jpeg().toBuffer());
  expect(photo).toMatchObject({ width: 300, height: 400 });
  expect(await sharp(await read(`${photo.key}/300.avif`)).metadata()).toMatchObject({ width: 300, height: 400 });
});

test('the place where a photo was taken is removed', async () => {
  const gps = {
    GPSLatitudeRef: 'N',
    GPSLatitude: '25/1 12/1 0/1',
    GPSLongitudeRef: 'E',
    GPSLongitude: '55/1 16/1 0/1',
  };
  const file = await sharp(brown).withExif({ IFD3: gps }).jpeg().toBuffer();
  expect((await sharp(file).metadata()).exif).toBeDefined();

  const photo = await saved(file);
  expect((await sharp(await read(`${photo.key}/960.avif`)).metadata()).exif).toBeUndefined();
});

test('the blurred preview stays small, even for a picture full of detail', async () => {
  const photo = await saved(await sharp(noise).png().toBuffer());
  expect(photo.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
  expect(photo.blurDataUrl.length).toBeLessThanOrEqual(700);
});

test.each([
  ['a text file', () => Buffer.from('this is not a picture'), 'file'],
  ['half a picture', async () => (await sharp(brown).png().toBuffer()).subarray(0, 900), 'file'],
  ['a picture with nothing in it', () => draw(600, 600).png().toBuffer(), 'file'],
  ['a drawing', () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), 'file'],
  [
    'a moving picture',
    () =>
      sharp(Buffer.alloc(9 * 18 * 3).fill(255, 9 * 9 * 3), {
        raw: { width: 9, height: 18, channels: 3, pageHeight: 9 },
      })
        .webp()
        .toBuffer(),
    'file',
  ],
  [
    'a picture with too many pixels',
    () =>
      sharp({ create: { ...brown.create, width: 10000, height: 5001 } })
        .png()
        .toBuffer(),
    'file',
  ],
  [
    'a photo more than three times as high as wide',
    () =>
      sharp({ create: { ...brown.create, width: 300, height: 901 } })
        .jpeg()
        .toBuffer(),
    'file',
  ],
  ['a photo as an iPhone keeps it (HEIC, the same family as AVIF)', () => sharp(brown).avif().toBuffer(), 'file'],
  ['a file that is too large', () => Buffer.alloc(UPLOAD_MAX_BYTES + 1), 'size'],
])('%s is refused and leaves nothing behind', async (_name, file, field) => {
  const before = await everything();
  expect(await savePhoto(db, await file())).toEqual({ ok: false, error: { code: 'VALIDATION', field } });
  expect(await everything()).toEqual(before);
});

test('a speck of dust in a large empty picture is answered quickly', async () => {
  const file = await draw(4000, 3000, '<rect x="1990" y="1490" width="10" height="10" fill="#000"/>').png().toBuffer();
  const start = Date.now();
  await savePhoto(db, file);
  expect(Date.now() - start).toBeLessThan(5000);
});

test('no files stay behind when the database refuses', async () => {
  const broken = { productImage: { create: () => Promise.reject(new Error('refused')) } } as unknown as Db;
  const before = await everything();
  await expect(savePhoto(broken, await sharp(brown).jpeg().toBuffer())).rejects.toThrow('refused');
  expect(await everything()).toEqual(before);
});

test('a photo may be kept for a year', async () => {
  const photo = await saved(await sharp(brown).jpeg().toBuffer());
  const answer = await ask(`${photo.key}/960.avif`);
  expect(answer.status).toBe(200);
  expect(answer.headers.get('content-type')).toBe('image/avif');
  expect(answer.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  expect(answer.headers.get('x-content-type-options')).toBe('nosniff');
});

// Every key here stays inside the test folder: if the check ever breaks, these tests really write and delete.
test('an address reaches photos and nothing beside them', async () => {
  await mkdir(`${env.UPLOADS_DIR}/products`, { recursive: true });
  await writeFile(`${env.UPLOADS_DIR}/secret.avif`, 'secret');
  const keys = ['secret.avif', 'products/../secret.avif', 'products/abc/../../secret.avif'];
  for (const key of [...keys, 'products/abc', 'products/abc/480.avif', 'products/ABC/480.avif', '']) {
    const answer = await ask(key);
    expect(answer.status, key).toBe(404);
    expect(await answer.text(), key).toBe('');
  }
});

test.each(['', 'products', 'products/..', 'products/abc/480.avif'])('"%s" is never removed', async (key) => {
  await expect(storage.remove(key)).rejects.toThrow('not the key');
});

test.each(['secret.avif', 'products/../secret.avif', 'products/abc'])('"%s" is never written', async (key) => {
  await expect(storage.put(key, Buffer.from('x'), 'image/avif')).rejects.toThrow('not the key');
});

test.each([
  ['before the answer begins', async () => {}], // Next.js then never touches the body
  [
    'in the middle of the photo',
    async (reader: ReadableStreamDefaultReader) => {
      await reader.read();
      await reader.cancel();
    },
  ],
])('a visitor who leaves %s leaves no file open', async (_when, leave) => {
  const photo = await saved(await sharp(noise).jpeg().toBuffer()); // larger than one read, like a real photo
  const freeNumber = () => {
    const number = openSync('package.json', 'r'); // the system always hands out the lowest free number
    closeSync(number);
    return number;
  };
  const before = freeNumber();
  for (let i = 0; i < 20; i++) {
    const { body } = await ask(`${photo.key}/960.avif`);
    if (body) await leave(body.getReader());
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(freeNumber()).toBe(before);
});

async function everything() {
  const folders = await readdir(`${env.UPLOADS_DIR}/products`).catch(() => []);
  return { folders, rows: await db.productImage.count() };
}

test('however many arrive at once, two are worked on at a time: the pages need threads too', async () => {
  const file = await sharp(brown).jpeg().toBuffer();
  let most = 0;
  const look = setInterval(() => {
    const { process } = sharp.counters(); // "queue" as well would count a photo twice while it moves from one to the other
    most = Math.max(most, process);
  }, 1);
  await Promise.all(Array.from({ length: 6 }, () => saved(file)));
  clearInterval(look);
  expect(most).toBe(2);
});
