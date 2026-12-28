import { expect, test } from 'vitest';
import { Refusal, settle } from '@/lib/result';

test('what the work returns becomes the data', async () => {
  expect(await settle(async () => 1042)).toEqual({ ok: true, data: 1042 });
});

test('a refusal becomes a failure with its field and details', async () => {
  const failure = { code: 'OUT_OF_STOCK', field: 'size', details: { count: 2 } } as const;
  const refuse = async () => {
    throw new Refusal(failure);
  };
  expect(await settle(refuse)).toEqual({ ok: false, error: failure });
});

test('every other error goes on', async () => {
  const broken = new Error('connection lost');
  await expect(settle(() => Promise.reject(broken))).rejects.toBe(broken);
});
