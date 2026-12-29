import { PLAQUE_MAX } from './limits';

const letters = new Intl.Segmenter('ar', { granularity: 'grapheme' });

/**
 * What can be written on the plaque (BR-12): letters, digits and a few signs, at most 20 characters, where an Arabic
 * letter with its vowel marks is one. Everything else is left out, by the page while somebody types and by the server.
 */
export function plaqueText(typed: string) {
  const words = typed
    .replace(/(^|[^\p{L}\p{M}])\p{M}+/gu, '$1') // a mark belongs to a letter, those of an emoji go with it
    .replace(/[^\p{L}\p{M}\p{N}\s.,'’\-&!،]/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1') // nobody needs more than three marks
    .replace(/\s+/g, ' ') // last, because what was left out may have stood between two spaces
    .trimStart();
  return Array.from(letters.segment(words), ({ segment }) => segment)
    .slice(0, PLAQUE_MAX)
    .join('');
}
