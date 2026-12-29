import 'server-only';
import { env } from '@/lib/env';
import { auth } from '../auth';

/** Which buttons to show, none at all without keys. The sample customer stands in for Google where it has none. */
export function signInWays() {
  const { google, apple } = auth.options.socialProviders;
  return (['google', 'apple', 'demo'] as const).filter(
    (way) => ({ google, apple, demo: env.DEMO_SIGN_IN && !google })[way],
  );
}
