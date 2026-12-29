import 'server-only';
import pino from 'pino';

export const log = pino();

/**
 * What an unexpected error may leave in the log. Prisma repeats everything it was given in its message, names and phone
 * numbers too, only the last line says what was wrong. A mail server repeats the address that it refuses.
 */
export function traceOf(error: unknown) {
  if (!(error instanceof Error)) return { error: typeof error };
  return {
    error: error.name,
    code: (error as { code?: string }).code,
    reason: error.message
      .trimEnd()
      .split('\n')
      .at(-1)
      ?.replace(/\S+@\S+/g, '…'),
    at: error.stack?.match(/^ {4}at .*$/gm)?.slice(0, 5),
  };
}
