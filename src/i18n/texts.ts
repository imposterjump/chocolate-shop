import { createTranslator, type Messages } from 'next-intl';
import type { Translator } from '@/lib/types';
import { AREAS } from './areas';
import type { Locale } from './routing';

/** All texts of a language. */
export async function loadTexts(locale: Locale) {
  const files = await Promise.all(AREAS.map((area) => import(`../../messages/${locale}/${area}.json`)));
  return Object.fromEntries(AREAS.map((area, i) => [area, files[i].default])) as Messages;
}

/** The texts where no page is around: in an email, on somebody's device, in a file. */
export const textsIn = async (locale: Locale): Promise<Translator> =>
  createTranslator({ locale, messages: await loadTexts(locale) });
