import type { Messages } from 'next-intl';
import { AREAS } from './areas';
import type { Locale } from './routing';

/** All texts of a language, for a page and for an email, which has no page around it. */
export async function loadTexts(locale: Locale) {
  const files = await Promise.all(AREAS.map((area) => import(`../../messages/${locale}/${area}.json`)));
  return Object.fromEntries(AREAS.map((area, i) => [area, files[i].default])) as Messages;
}
