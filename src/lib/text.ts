import { z } from 'zod';

/** Every text that somebody typed: trimmed, and without the character 0, which PostgreSQL refuses with an error. */
export const text = (max: number) =>
  z
    .string()
    .transform((typed) => typed.replaceAll('\u0000', '').trim())
    .pipe(z.string().max(max));
