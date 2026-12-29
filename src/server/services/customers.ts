import 'server-only';
import type { Locale } from '@/i18n/routing';
import type { Db } from '../db';

/**
 * Gives an account its customer: the guest who ordered with this email before, with all their orders, or a new one. Asked
 * at every sign-in, so that nothing is lost if it fails once. Name and mobile of the guest stay: whoever ordered with a
 * foreign email shows its owner that order anyway.
 */
export async function linkCustomer(db: Db, userId: string, locale: Locale) {
  const user = await db.user.findUnique({ where: { id: userId }, include: { customer: true } });
  if (user?.role !== 'customer' || !user.emailVerified || user.customer) return;
  const email = user.email.toLowerCase();
  // Two sign-ins at once: the second one finds everything done
  await db.customer.createMany({ data: { userId, email, name: user.name, locale }, skipDuplicates: true });
  await db.customer.updateMany({ where: { email, userId: null }, data: { userId } });
}
