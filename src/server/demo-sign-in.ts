import 'server-only';
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint, formCsrfMiddleware } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';

const OMAR = { name: 'Omar', email: 'omar@example.com', emailVerified: true };

/** Signs in one sample customer, so that accounts can be shown without Google. Only with DEMO_SIGN_IN, never in production. */
export const demoSignIn = {
  id: 'demo-sign-in',
  endpoints: {
    signInDemo: createAuthEndpoint('/sign-in/demo', { method: 'POST', use: [formCsrfMiddleware] }, async (ctx) => {
      const { internalAdapter } = ctx.context;
      const found = await internalAdapter.findUserByEmail(OMAR.email);
      const user = found?.user ?? (await internalAdapter.createUser(OMAR, { method: 'demo' }));
      if ('role' in user && user.role !== 'customer') throw ctx.error('FORBIDDEN'); // the team has made it one of its own
      const session = await internalAdapter.createSession(user.id);
      await setSessionCookie(ctx, { session, user });
      return ctx.json({ ok: true });
    }),
  },
} satisfies BetterAuthPlugin;
