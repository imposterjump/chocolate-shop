import type { OrderItem, OrderItemExtra } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import { nameIn } from './item';

/** What a line of an order says, in the language of the page: an order keeps its names in both. */
export const contentsOf = (item: OrderItem & { extras: OrderItemExtra[] }, locale: Locale) => {
  const { quantity, inscription, lineTotalFils: fils } = item;
  const extras = item.extras.map((extra) => ({ name: nameIn(locale, extra, ''), text: extra.text }));
  return { quantity, name: nameIn(locale, item, ''), fils, inscription, extras };
};
