import 'server-only';
import { env } from '@/lib/env';
import { db } from '../db';
import { getSettings } from '../queries/settings';
import { sendMail } from './mail';
import { passwordMail } from './messages';

/** The link to choose a password. Only for the team, customers have none. */
export async function sendPasswordLink(userId: string, token: string) {
  const [user, shop] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true, role: true } }),
    getSettings(),
  ]);
  if (user.role === 'customer') return;
  const { teamLocale: locale } = shop;
  const link = `${env.APP_URL}/${locale}/admin/reset?token=${token}`;
  await sendMail(user.email, await passwordMail('password', { name: user.name, link }, { shop, locale }));
}
