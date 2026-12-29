import { afterEach, expect, test, vi } from 'vitest';
import { answerOf, ok, PATIENCE_MS, Refusal, settle } from '@/lib/result';

afterEach(() => {
  vi.useRealTimers();
});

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

test('a lost connection and a silent one are both no answer', async () => {
  vi.useFakeTimers();
  const none = { ok: false, error: { code: 'UNKNOWN' } };
  expect(await answerOf(Promise.reject(new Error('Failed to fetch')))).toEqual(none);
  const silent = answerOf(new Promise<never>(() => {}));
  const slow = answerOf(
    new Promise<ReturnType<typeof ok<string>>>((end) => setTimeout(end, PATIENCE_MS - 1, ok('late'))),
  );
  await vi.advanceTimersByTimeAsync(PATIENCE_MS);
  expect(await silent).toEqual(none);
  expect(await slow).toEqual(ok('late'));
});
