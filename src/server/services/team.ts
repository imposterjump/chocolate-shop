import 'server-only';
import type { z } from 'zod';
import { fail, ok, Refusal, settle } from '@/lib/result';
import type { Invitation } from '@/lib/settings';
import { auth } from '../auth';
import type { Database, Db } from '../db';
import type { Team } from '../session';

type News = { name?: string; role?: Team; banned?: boolean };

/**
 * There is always an owner who can sign in. Whoever was only invited does not count, that email may never arrive. Whoever
 * gets another role or is switched off is signed out everywhere. Their devices stay: each time it is asked who belongs to
 * the team (`tellTeam`).
 */
export const changeMember = (db: Database, id: string, news: News) =>
  settle(() =>
    db.$transaction(async (tx) => {
      // One change after the other, so that two owners who remove each other at the same moment do not both succeed
      await tx.$executeRaw`SELECT 1 FROM "StoreSettings" WHERE id = 1 FOR NO KEY UPDATE`;
      const before = await tx.user.findUnique({ where: { id }, select: { role: true, banned: true } });
      const role = news.role ?? before?.role;
      const banned = news.banned ?? before?.banned;
      if (!before || role === 'customer') throw new Refusal({ code: 'NOT_FOUND' });
      const canSignIn = { role: 'owner', banned: false, accounts: { some: { providerId: 'credential' } } };
      const others = await tx.user.count({ where: { ...canSignIn, id: { not: id } } });
      if (others === 0 && (role !== 'owner' || banned)) throw new Refusal({ code: 'LAST_OWNER' });
      await tx.user.update({ where: { id }, data: news });
      if (role !== before.role || banned !== before.banned) await tx.session.deleteMany({ where: { userId: id } });
    }),
  );

/**
 * Somebody new, a customer who works here from now on and keeps the own name, or somebody who was switched off. Whoever
 * is in the team already gets one more link and stays what they are, oneself too. The answer says who was known.
 */
export async function invite(db: Database, { name, email, role }: z.output<typeof Invitation>) {
  const select = { id: true, name: true, role: true, banned: true };
  const known = await db.user.findUnique({ where: { email }, select });
  const wasTeam = known && known.role !== 'customer';
  const isMember = wasTeam && !known.banned;
  if (!known) await auth.api.createUser({ body: { name, email, role, data: { emailVerified: true } } });
  else if (!isMember) {
    const changed = await changeMember(db, known.id, { name: wasTeam ? name : undefined, role, banned: false });
    if (!changed.ok) return changed;
  }
  await auth.api.requestPasswordReset({ body: { email } });
  const there = isMember && { was: 'there' as const, name: known.name, role: known.role as Team };
  const back = wasTeam && { was: 'back' as const, name, role };
  return ok(there || back || undefined);
}

/**
 * An invitation that nobody has answered, with a slip in its address perhaps. The link leads nowhere any more, and nobody
 * is left behind. Only whoever was a customer before is one again.
 */
export const takeBack = (db: Database, id: string) =>
  settle(() =>
    db.$transaction(async (tx) => {
      const where = { id, role: { not: 'customer' }, accounts: { none: { providerId: 'credential' } } };
      const { count } = await tx.user.updateMany({ where, data: { role: 'customer', banned: false } });
      if (count === 0) throw new Refusal({ code: 'NOT_FOUND' });
      await tx.verification.deleteMany({ where: { value: id } });
      await tx.session.deleteMany({ where: { userId: id } });
      await tx.user.deleteMany({ where: { id, accounts: { none: {} } } });
    }),
  );

/** As after "Forgot password". Whoever is switched off could do nothing with it. */
export async function sendLink(db: Db, id: string) {
  const where = { id, role: { not: 'customer' }, banned: false };
  const person = await db.user.findFirst({ where, select: { email: true } });
  if (!person) return fail({ code: 'NOT_FOUND' });
  await auth.api.requestPasswordReset({ body: { email: person.email } });
  return ok(undefined);
}
