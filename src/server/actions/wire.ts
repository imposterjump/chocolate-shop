import 'server-only';
import type { z } from 'zod';
import { fail, type Result } from '@/lib/result';
import { log, traceOf } from '../log';
import { currentUser, may, type Team, type User } from '../session';

/**
 * Every action of the admin is built with this, so that nobody can forget the check. Who may not is told so before
 * anything is read. The name is for the log.
 */
export function teamAction<Schema extends z.ZodType, T>(
  name: string,
  role: Team,
  schema: Schema,
  work: (input: z.output<Schema>, context: { user: User; now: Date }) => Promise<Result<T>>,
) {
  return async (input: z.input<Schema>): Promise<Result<T>> => {
    try {
      const user = await currentUser();
      if (!may(user, role)) return fail({ code: 'NOT_ALLOWED' });
      const read = schema.safeParse(input);
      if (!read.success) return fail({ code: 'VALIDATION', field: read.error.issues[0]?.path.join('.') });
      return await work(read.data, { user, now: new Date() });
    } catch (error) {
      log.error({ action: name, ...traceOf(error) }, 'action failed');
      return fail({ code: 'UNKNOWN' });
    }
  };
}
