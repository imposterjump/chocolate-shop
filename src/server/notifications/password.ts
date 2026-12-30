import 'server-only';
import { env } from '@/lib/env';
import { db } from '../db';
import { getSettings } from '../queries/settings';
import { sendMail } from './mail';
import { passwordMail } from './messages';

/**
 * The link to choose a password. Only for the team: customers have none, and whoever is switched off could not use it.
 * Somebody who has never chosen one is being invited. It leads over the library, which looks whether it still works.
 */
export async function sendPasswordLink(userId: string, token: string) {
  const [user, shop] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        role: true,
        banned: true,
        accounts: { where: { providerId: 'credential' }, select: { id: true } },
      },
    }),
    getSettings(),
  ]);
  if (user.role === 'customer' || user.banned) return;
  const { teamLocale: locale } = shop;
  const link = `${env.APP_URL}/api/auth/reset-password/${token}?callbackURL=/${locale}/admin/reset`;
  const message = user.accounts.length > 0 ? 'password' : 'invite';
  await sendMail(user.email, await passwordMail(message, { name: user.name, link }, { shop, locale }));
}
