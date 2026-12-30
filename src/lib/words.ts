import type { Locale } from '@/i18n/routing';

const languageOf = (locale: Locale) => (locale === 'ar' ? 'ar-AE' : 'en-GB');

/**
 * "Dubai, Sharjah and Ajman", «دبي والشارقة وعجمان». For what the server writes, or what only the browser draws (the cart).
 * Never for both: a browser may know other rules for a language, and React would find another text than it expects.
 */
export const joinWords = (words: string[], locale: Locale) => new Intl.ListFormat(languageOf(locale)).format(words);

/** "Sara Ahmed" is Sara. But «عبد الله أحمد» is عبد الله, and "Dr. Sara" is Dr. Sara: such a first word is no name. */
export const firstName = (name: string) =>
  /^(\S+\.\s*)?((عبد|أبو|ابو|أم|ام|abd([\s-]+[ae]l)?|abdul|abdel|abu|umm)[\s-]+)?\S+/iu.exec(name.trim())?.[0] ?? name;

/** By letters as one sees them, so that no Arabic mark and no emoji is cut in half. */
export function shorten(text: string, max: number) {
  const letters = Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);
  return letters.length > max ? `${letters.slice(0, max).join('')}…` : text;
}

/** Somebody's own words, or a name, inside a sentence of ours: a Latin name leaves an Arabic sentence as it is. */
export const apart = (words: string) => `\u2068${words}\u2069`;
export const quoted = (words: string, locale: Locale) => (locale === 'ar' ? `«${apart(words)}»` : `“${words}”`);

/** The first letter as at the beginning of a sentence. */
export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** "Name, Price", the same in every browser. */
export const listWords = (words: string[], locale: Locale) => words.join(locale === 'ar' ? '، ' : ', ');
