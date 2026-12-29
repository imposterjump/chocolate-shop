import type { OrderItem, OrderItemExtra } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';

/** What a line of an order says, in the language of the page: an order keeps its names in both. */
export const contentsOf = (item: OrderItem & { extras: OrderItemExtra[] }, locale: Locale) => {
  const nameOf = (one: { nameEn: string; nameAr: string }) => (locale === 'ar' ? one.nameAr : one.nameEn);
  const { quantity, inscription, lineTotalFils: fils } = item;
  const extras = item.extras.map((extra) => ({ name: nameOf(extra), text: extra.text }));
  return { quantity, name: nameOf(item), fils, inscription, extras };
};
