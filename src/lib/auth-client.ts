import { createAuthClient } from 'better-auth/client';

/** Passwords go this way and never through a server action: the limits against guessing only count /api/auth. */
export const authClient = createAuthClient({
  fetchOptions: {
    // Without a connection fetch throws, and that would take the whole page away. So it answers like a broken server
    customFetchImpl: (...request) => fetch(...request).catch(() => new Response(null, { status: 503 })),
  },
});
