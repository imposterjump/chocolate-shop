import 'server-only';
import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import { db } from '../db';

/** The one row with everything the owner can set. However many parts of a page need it, the database is asked once. */
export const getSettings = cache(() => db.storeSettings.findUniqueOrThrow({ where: { id: 1 } }));

/** The name of the shop in the language of the page. */
export async function getShopName() {
  const [locale, { nameEn, nameAr }] = await Promise.all([getLocale(), getSettings()]);
  return locale === 'ar' ? nameAr : nameEn;
}
