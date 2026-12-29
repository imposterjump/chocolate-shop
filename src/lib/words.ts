import type { Locale } from '@/i18n/routing';

// Only for the server: a browser may know other rules for a language, and React would find another text than it expects

const languageOf = (locale: Locale) => (locale === 'ar' ? 'ar-AE' : 'en-GB');

/** "Dubai, Sharjah and Ajman", «دبي والشارقة وعجمان» */
export const joinWords = (words: string[], locale: Locale) => new Intl.ListFormat(languageOf(locale)).format(words);
