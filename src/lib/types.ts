import type { createTranslator, Messages } from 'next-intl';

/** Works in pages and in emails, and knows our texts: a key that does not exist does not compile. */
export type Translator = ReturnType<typeof createTranslator<Messages>>;
