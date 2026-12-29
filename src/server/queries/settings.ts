import 'server-only';
import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import { db } from '../db';

/** The one row with everything the owner can set. However many parts of a page need it, the database is asked once. */
export const getSettings = cache(() => db.storeSettings.findUniqueOrThrow({ where: { id: 1 } }));

/** The branches where an order can be picked up now. None: the shop only delivers (BR-31). */
export const getBranches = cache(() => db.branch.findMany({ where: { isActive: true }, orderBy: { position: 'asc' } }));

/** The name of the shop in the language of the page. */
export async function getShopName() {
  const [locale, { nameEn, nameAr }] = await Promise.all([getLocale(), getSettings()]);
  return locale === 'ar' ? nameAr : nameEn;
}
