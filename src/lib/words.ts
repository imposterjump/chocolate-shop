import type { Locale } from '@/i18n/routing';

const languageOf = (locale: Locale) => (locale === 'ar' ? 'ar-AE' : 'en-GB');

/**
 * "Dubai, Sharjah and Ajman", «دبي والشارقة وعجمان». Only for the server: a browser may know other rules for a language,
 * and React would find another text than it expects.
 */
export const joinWords = (words: string[], locale: Locale) => new Intl.ListFormat(languageOf(locale)).format(words);

/** "Name, Price", the same in every browser. */
export const listWords = (words: string[], locale: Locale) => words.join(locale === 'ar' ? '، ' : ', ');
