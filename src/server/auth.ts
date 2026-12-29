import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { admin } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { defaultStatements } from 'better-auth/plugins/admin/access';
import { env } from '@/lib/env';
import { db } from './db';
import { log, traceOf } from './log';

const access = createAccessControl(defaultStatements);
const owner = access.newRole({
  user: ['create', 'list', 'set-role', 'ban', 'set-password'],
  session: ['list', 'revoke'],
});
const nothing = access.newRole({ user: [], session: [] });

const DAY = 60 * 60 * 24;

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
  session: { expiresIn: 30 * DAY, updateAge: DAY },
  // Counts are kept in the database: in memory they would not work with two copies of the app.
  // The library allows 3 sign-ins in 10 seconds per address. That is right for passwords, but phones in one
  // mobile network share an address, so Google and Apple need more room.
  rateLimit: { enabled: true, storage: 'database', customRules: { '/sign-in/social': { window: 10, max: 100 } } },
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
  plugins: [
    admin({
      defaultRole: 'customer',
      adminRoles: ['owner'],
      ac: access,
      roles: { owner, staff: nothing, customer: nothing },
    }),
    nextCookies(), // must be last
  ],
});
