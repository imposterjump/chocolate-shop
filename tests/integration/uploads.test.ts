import { readdir, rm } from 'node:fs/promises';
import sharp from 'sharp';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { POST } from '@/app/api/uploads/route';
import { env } from '@/lib/env';
import { UPLOAD_MAX_BYTES } from '@/lib/limits';
import { db } from '@/server/db';
import { log } from '@/server/log';
import { storage } from '@/server/storage';
import { invite, password, removePeople, signIn } from './people';

let cookie = '';
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie }) }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

const cookies = { nobody: '', customer: '', staff: '', owner: '' };
let photo = Buffer.alloc(0);
beforeAll(async () => {
  await removePeople();
  for (const role of ['customer', 'staff', 'owner'] as const) {
    await invite(`${role}@test.example`, role, password);
    cookies[role] = (await signIn(`${role}@test.example`)).cookie;
  }
  const picture = { create: { width: 600, height: 400, channels: 3 as const, background: '#8a5a3c' } };
  photo = await sharp(picture).jpeg().toBuffer();
});
afterAll(async () => {
  await rm(env.UPLOADS_DIR, { recursive: true, force: true });
  await db.productImage.deleteMany();
  await removePeople();
  await db.$disconnect();
});

async function upload(body: BodyInit | null, headers: Record<string, string> = {}) {
  const request = { method: 'POST', body, duplex: 'half', headers: { origin: env.APP_URL, ...headers } };
  const answer = await POST(new Request(`${env.APP_URL}/api/uploads`, request));
  return { status: answer.status, answer: await answer.json() };
}
const refusal = (code: string, field?: string) => ({ ok: false, error: field ? { code, field } : { code } });

test('only the owner can send a photo, and only from our own pages', async () => {
  for (cookie of [cookies.nobody, cookies.customer, cookies.staff]) {
    expect(await upload(photo)).toEqual({ status: 403, answer: refusal('NOT_ALLOWED') });
  }
  cookie = cookies.owner;
  for (const origin of ['https://evil.example', `${env.APP_URL}.evil.example`, 'null', '']) {
    expect(await upload(photo, { origin }), origin).toEqual({ status: 403, answer: refusal('NOT_ALLOWED') });
  }
  expect(await db.productImage.count()).toBe(0);

  const { status, answer } = await upload(photo);
  expect(status).toBe(201);
  const { id } = await db.productImage.findFirstOrThrow({ where: { productId: null } });
  expect(answer).toMatchObject({ ok: true, data: { id, isCutout: false, width: 480 } });
});

test('what is no picture or nothing at all is refused, and nothing is kept', async () => {
  cookie = cookies.owner;
  const before = await db.productImage.count();
  for (const body of ['this is no picture', '', null]) {
    expect(await upload(body)).toEqual({ status: 400, answer: refusal('VALIDATION', 'file') });
  }
  expect(await db.productImage.count()).toBe(before);
});

test('the reading stops at 12 MB, whatever the header says', async () => {
  cookie = cookies.owner;
  const tooLarge = { status: 413, answer: refusal('VALIDATION', 'size') };
  expect(await upload(photo, { 'content-length': String(UPLOAD_MAX_BYTES + 1) })).toEqual(tooLarge);

  const part = new Uint8Array(1024 * 1024);
  let sent = 0;
  let isStopped = false;
  const endless = new ReadableStream({
    pull: (body) => {
      sent += part.length;
      body.enqueue(part);
    },
    cancel: () => {
      isStopped = true;
    },
  });
  expect(await upload(endless, { 'content-length': '1000' })).toEqual(tooLarge);
  expect(sent).toBeLessThan(UPLOAD_MAX_BYTES + 3 * part.length);
  expect(isStopped).toBe(true);
});

test('whoever leaves the page while a photo is on its way is no error in the log', async () => {
  cookie = cookies.owner;
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  for (const isLeft of [true, false]) {
    error.mockClear();
    const left = new AbortController();
    const broken = new ReadableStream({
      pull: (body) => {
        if (isLeft) left.abort();
        body.error(new Error('the connection is gone'));
      },
    });
    const request = { method: 'POST', body: broken, duplex: 'half', headers: { origin: env.APP_URL } };
    const answer = await POST(new Request(`${env.APP_URL}/api/uploads`, { ...request, signal: left.signal }));
    expect(answer.status).toBe(500);
    expect(error).toHaveBeenCalledTimes(isLeft ? 0 : 1);
  }
});

test('a full disk is answered in plain words, and nothing half finished is left', async () => {
  cookie = cookies.owner;
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  const [folders, rows] = [await readdir(`${env.UPLOADS_DIR}/products`), await db.productImage.count()];
  vi.spyOn(storage, 'put').mockRejectedValueOnce(new Error('ENOSPC: no space left on device'));
  expect(await upload(photo)).toEqual({ status: 500, answer: refusal('UNKNOWN') });
  expect(error.mock.lastCall).toMatchObject([
    { action: 'upload', reason: 'ENOSPC: no space left on device' },
    expect.any(String),
  ]);
  expect(await readdir(`${env.UPLOADS_DIR}/products`)).toEqual(folders);
  expect(await db.productImage.count()).toBe(rows);
});
