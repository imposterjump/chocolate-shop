import 'server-only';
import type { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import type { Me } from '@/lib/order-schema';
import type { Database, Db } from '../db';

/** The address of a deleted account. Nobody can have one there. */
export const NOWHERE = '@invalid.example';
/** A customer who is not a deleted account. */
export const isThere = { email: { not: { endsWith: NOWHERE } } } satisfies Prisma.CustomerWhereInput;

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

/** Name, mobile and the language of the emails. The email belongs to Google or Apple (FR-ACC-04). */
export const saveDetails = (db: Db, userId: string, { name, phone, locale }: z.output<typeof Me>) =>
  db.customer.update({ where: { userId }, data: { name, phone, locale, user: { update: { name } } } });

/**
 * The sign-in, the codes and the devices go. The customer stays without anything that says who it was, because the books
 * need the orders, and those keep their own address, as the law about invoices asks (FR-ACC-05).
 */
export const deleteAccount = (db: Database, userId: string) =>
  db.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { userId }, select: { id: true } });
    if (customer) {
      const { id } = customer;
      await tx.customerCode.deleteMany({ where: { customerId: id } });
      await tx.pushSubscription.deleteMany({ where: { order: { customerId: id } } });
      const nobody = { userId: null, email: `deleted-${id}${NOWHERE}`, name: '–', phone: null };
      await tx.customer.update({ where: { id }, data: nobody });
    }
    await tx.user.delete({ where: { id: userId } }); // and with it its sessions, on every device
  });
