import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { admin } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { defaultStatements } from 'better-auth/plugins/admin/access';
import { env } from '@/lib/env';
import { db } from './db';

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
    sendResetPassword: async ({ user }) => {
      // `user` here has no role in its type, so ask the database.
      const found = await db.user.findUnique({ where: { id: user.id }, select: { role: true } });
      if (!found || found.role === 'customer') return;
      // Phase 2 sends the email.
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
