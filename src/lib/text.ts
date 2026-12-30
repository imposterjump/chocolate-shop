import { z } from 'zod';

/** Every text that somebody typed: trimmed, and without the character 0, which PostgreSQL refuses with an error. */
export const text = (max: number) =>
  z
    .string()
    .transform((typed) => typed.replaceAll('\u0000', '').trim())
    .pipe(z.string().max(max));

/**
 * Every email that we store or look for. In lower case, so that nobody is there twice, and without the invisible
 * direction marks (\p{Cf}) that come along when it is copied from an Arabic message.
 */
export const email = text(254)
  .transform((typed) =>
    typed
      .replace(/\p{Cf}/gu, '')
      .trim()
      .toLowerCase(),
  )
  .pipe(z.email('email')); // what the forms say then: "missing.email" of the checkout, "set.wrong.email" of the admin
