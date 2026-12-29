import type errors from '../../messages/en/errors.json';

/** Every code is a text in messages/<language>/errors.json. A code without a text does not compile. */
export type ErrorCode = keyof typeof errors;
export type Failure = { code: ErrorCode; field?: string; details?: Record<string, string | number> };
export type Result<T = void> = { ok: true; data: T } | { ok: false; error: Failure };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = (error: Failure): Result<never> => ({ ok: false, error });

/** No answer takes longer. A browser waits for minutes when a phone has lost its network without noticing it. */
export const PATIENCE_MS = 15_000;

/**
 * What an action answers. A lost connection and a silent one give no answer, and in the browser that is a Result too.
 * What was sent may still have arrived: whoever asks again has to be recognised.
 */
export function answerOf<T>(action: Promise<Result<T>>): Promise<Result<T>> {
  const none = fail({ code: 'UNKNOWN' });
  const silence = new Promise<Result<never>>((end) => setTimeout(end, PATIENCE_MS, none));
  return Promise.race([action.catch(() => none), silence]);
}

/** Thrown inside a database transaction, so that everything already written there is undone. */
export class Refusal extends Error {
  constructor(readonly failure: Failure) {
    super(failure.code);
  }
}

/** Runs a transaction and turns a Refusal into a Result. Every other error goes on and is logged. */
export async function settle<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await work());
  } catch (error) {
    if (error instanceof Refusal) return fail(error.failure);
    throw error;
  }
}
