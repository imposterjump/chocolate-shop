import { createAuthClient } from 'better-auth/client';
import { PATIENCE_MS } from './result';

/** Passwords go this way and never through a server action: the limits against guessing only count /api/auth. */
export const authClient = createAuthClient({
  fetchOptions: {
    timeout: PATIENCE_MS, // a phone that has lost its network without noticing it would wait for minutes
    // Without a connection fetch throws, and that would take the whole page away. So it answers like a broken server
    customFetchImpl: (...request) => fetch(...request).catch(() => new Response(null, { status: 503 })),
  },
});
