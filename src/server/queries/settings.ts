import 'server-only';
import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import { atDubai, dubaiDay } from '@/lib/dates';
import { fieldsOf } from '@/lib/settings';
import { whereOver } from '@/lib/status';
import { db } from '../db';
import type { Team } from '../session';

/** The one row with everything the owner can set. However many parts of a page need it, the database is asked once. */
export const getSettings = cache(() => db.storeSettings.findUniqueOrThrow({ where: { id: 1 } }));

/** The branches where an order can be picked up now. None: the shop only delivers (BR-31). */
export const getBranches = cache(() => db.branch.findMany({ where: { isActive: true }, orderBy: { position: 'asc' } }));

/** The name of the shop in the language of the page. */
export async function getShopName() {
  const [locale, { nameEn, nameAr }] = await Promise.all([getLocale(), getSettings()]);
  return locale === 'ar' ? nameAr : nameEn;
}

/** Who may enter the admin, those who are switched off too. */
export async function getTeam() {
  const people = await db.user.findMany({
    where: { role: { in: ['owner', 'staff'] } },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      banned: true,
      accounts: { where: { providerId: 'credential' }, select: { id: true } },
    },
  });
  return people.map(({ role, accounts, ...person }) => ({
    ...person,
    role: role as Team,
    hasPassword: accounts.length > 0,
  }));
}
export type Member = Awaited<ReturnType<typeof getTeam>>[number];

/** Everything for the page of the settings, also what is switched off, and how many orders are due on each day. */
export async function getSettingsToEdit(now: Date) {
  const [settings, branches, windows, extras, due] = await Promise.all([
    getSettings(),
    db.branch.findMany({ orderBy: { position: 'asc' } }),
    db.timeWindow.findMany({ orderBy: { startMinute: 'asc' } }),
    db.extra.findMany({ orderBy: { position: 'asc' } }),
    db.order.groupBy({
      by: ['dueFrom'],
      where: { dueFrom: { gte: atDubai(dubaiDay(now), 0) }, status: whereOver(false) },
      _count: true,
    }),
  ]);
  const dueOn: Record<string, number> = {};
  for (const { dueFrom, _count } of due) {
    const day = dubaiDay(dueFrom);
    dueOn[day] = (dueOn[day] ?? 0) + _count;
  }
  return { fields: fieldsOf(settings, { branches, windows, extras }, now), dueOn };
}
