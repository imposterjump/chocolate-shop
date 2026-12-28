import 'server-only';
import { getMessages } from 'next-intl/server';
import type { Area } from './areas';

/**
 * Texts for client components. Name the areas a layout needs and pass the result to NextIntlClientProvider.
 * Without this every visitor receives every text, the admin's included.
 * A nested provider replaces the outer one, so repeat 'common' and 'errors' there.
 */
export async function clientTexts(...areas: Area[]) {
  const all = await getMessages();
  return Object.fromEntries(areas.map((area) => [area, all[area]]));
}
