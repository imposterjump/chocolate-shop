import type { OrderItem, OrderItemExtra } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import { nameIn } from './item';
import { joinWords } from './words';

/** What a line of an order says, in the language of the page: an order keeps its names in both. */
export const contentsOf = (item: OrderItem & { extras: OrderItemExtra[] }, locale: Locale) => {
  const { quantity, inscription, lineTotalFils: fils } = item;
  const extras = item.extras.map((extra) => ({ name: nameIn(locale, extra, ''), text: extra.text }));
  return { quantity, name: nameIn(locale, item, ''), fils, inscription, extras };
};

type Named = { quantity: number; nameEn: string; nameAr: string };
/** "2 × The Evening Box and The Rose Box" */
export const sayItems = (items: Named[], locale: Locale) =>
  joinWords(
    items.map((item) => (item.quantity > 1 ? `${item.quantity} × ` : '') + nameIn(locale, item, '')),
    locale,
  );
