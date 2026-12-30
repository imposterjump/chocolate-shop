import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createAuthMiddleware } from 'better-auth/api';
import { admin } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { env } from '@/lib/env';
import { appleSecret } from './apple-secret';
import { db } from './db';
import { demoSignIn } from './demo-sign-in';
import { DEVICE_ORDERS } from './device-orders';
import { log, traceOf } from './log';
import { linkCustomer } from './services/customers';

// The plugin brings addresses that manage people. They would let the last owner go, so they are closed to everybody, also
// to an owner. `services/team.ts` does it instead: what it asks the library for on the server needs no right
const nothing = createAccessControl({}).newRole({});

const DAY = 60 * 60 * 24;

/** Without its keys a way to sign in does not exist, and nobody sees its button (`signInWays`). */
function socialProviders() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;
  const { APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY } = env;
  const google = GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET;
  const apple = APPLE_CLIENT_ID && APPLE_TEAM_ID && APPLE_KEY_ID && APPLE_PRIVATE_KEY;
  return {
    google: google
      ? { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, prompt: 'select_account' as const }
      : undefined,
    apple: apple
      ? {
          clientId: APPLE_CLIENT_ID,
          clientSecret: appleSecret(
            { clientId: APPLE_CLIENT_ID, teamId: APPLE_TEAM_ID, keyId: APPLE_KEY_ID, privateKey: APPLE_PRIVATE_KEY },
            new Date(),
          ),
        }
      : undefined,
  };
}

const ROOM = { window: 10, max: 100 };

export const auth = betterAuth({
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: 'postgresql' }),
  telemetry: { enabled: false },
  // What it writes into the log by itself. An error of Prisma repeats what was typed, so both parts are cleaned
  logger: {
    log: (level, message, error) =>
      log[level](error instanceof Error ? traceOf(error) : {}, traceOf(new Error(message)).reason),
  },
  // Then one signs in again. Renewed here, a stolen cookie would work for as long as it is used
  session: { expiresIn: 30 * DAY, disableSessionRefresh: true },
  // Counts are kept in the database: in memory they would not work with two copies of the app.
  // The library allows 3 sign-ins in 10 seconds per address. That is right for passwords, but phones in one
  // mobile network share an address, so Google and Apple need more room.
  rateLimit: { enabled: true, storage: 'database', customRules: { '/sign-in/social': ROOM, '/sign-in/demo': ROOM } },
  socialProviders: socialProviders(),
  trustedOrigins: ['https://appleid.apple.com'], // Apple answers with a form of its own
  // Whoever comes back from there after more than ten minutes, or twice: to our choice, not to a page of the library
  onAPIError: { errorURL: `${env.APP_URL}/sign-in` },
  // Google and Apple open the same account when they say that the email is verified. Nothing is trusted without that
  account: { accountLinking: { enabled: true }, encryptOAuthTokens: true },
  // Only the team has passwords, and only by invitation.
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: DAY,
    // Nobody waits for it: the time it takes would tell a stranger which emails belong to the team.
    // It is loaded only now: `owner:ensure` uses this file without Next.js, and there next-intl cannot start
    sendResetPassword: async ({ user, token }) => {
      import('./notifications/password')
        .then(({ sendPasswordLink }) => sendPasswordLink(user.id, token))
        .catch((error) => log.error(traceOf(error), 'password email failed'));
    },
  },
  hooks: {
    // Whoever signs out leaves nothing behind, also no order that was placed here before they had signed in
    after: createAuthMiddleware(async (context) => {
      if (context.path === '/sign-out') context.setCookie(DEVICE_ORDERS, '', { path: '/', maxAge: 0 });
    }),
  },
  databaseHooks: {
    // An email that nobody has proven gets no account: it would keep out its owner, who comes later
    user: { create: { before: async ({ emailVerified }) => (emailVerified ? undefined : false) } },
    session: {
      create: {
        // The account works without it, and the next sign-in tries again
        after: async ({ userId }, context) => {
          const wanted = context?.getCookie('NEXT_LOCALE') ?? context?.headers?.get('accept-language') ?? '';
          const first = /\b(ar|en)\b/.exec(wanted)?.[0]; // "fr-FR,ar;q=0.8" reads Arabic here, like the pages
          await linkCustomer(db, userId, first === 'ar' ? 'ar' : 'en').catch((error) =>
            log.error(traceOf(error), 'customer not linked'),
          );
        },
      },
    },
  },
  // Without its `nextCookies`: only the addresses of the library set cookies, and those can do it themselves. In an action it
  // would take away the cookie of a sign-in that has ended. Next.js draws the page anew then, and what was typed is gone
  plugins: [
    admin({ defaultRole: 'customer', roles: { owner: nothing, staff: nothing, customer: nothing } }),
    ...(env.DEMO_SIGN_IN ? [demoSignIn] : []),
  ],
});
