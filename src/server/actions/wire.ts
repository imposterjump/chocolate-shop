import 'server-only';
import type { z } from 'zod';
import { fail, type Result } from '@/lib/result';
import { log, traceOf } from '../log';
import { currentUser, may, type Team, type User } from '../session';

/** What an action answers when something breaks. The name is for the log. */
async function guard<T>(name: string, work: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await work();
  } catch (error) {
    log.error({ action: name, ...traceOf(error) }, 'action failed');
    return fail({ code: 'UNKNOWN' });
  }
}

const wrong = (error: z.ZodError) => fail({ code: 'VALIDATION', field: error.issues[0]?.path.join('.') });

/** Every action of the shop. It is open to everybody, so what it reads is limited by its schema and nothing else. */
export function shopAction<Schema extends z.ZodType, T>(
  name: string,
  schema: Schema,
  work: (input: z.output<Schema>, context: { now: Date }) => Promise<Result<T>>,
) {
  return (input: z.input<Schema>) =>
    guard(name, async () => {
      const read = schema.safeParse(input);
      return read.success ? work(read.data, { now: new Date() }) : wrong(read.error);
    });
}

/**
 * Every action of the admin is built with this, so that nobody can forget the check. Who may not is told so before
 * anything is read.
 */
export function teamAction<Schema extends z.ZodType, T>(
  name: string,
  role: Team,
  schema: Schema,
  work: (input: z.output<Schema>, context: { user: User; now: Date }) => Promise<Result<T>>,
) {
  return (input: z.input<Schema>) =>
    guard(name, async () => {
      const user = await currentUser();
      if (!may(user, role)) return fail({ code: 'NOT_ALLOWED' });
      const read = schema.safeParse(input);
      return read.success ? work(read.data, { user, now: new Date() }) : wrong(read.error);
    });
}
