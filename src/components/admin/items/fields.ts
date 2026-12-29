import { missingIn, readCount, readPrice } from '@/lib/item';
import { showMoney } from '@/lib/money';
import type { ItemToEdit } from '@/server/queries/items';

/** What stands in the fields of the editor, the numbers as they are typed. A new chocolate has empty ones. */
export const fieldsOf = (item: ItemToEdit | null) => ({
  ground: item?.ground ?? 'PLAIN',
  nameEn: item?.nameEn ?? '',
  nameAr: item?.nameAr ?? '',
  descriptionEn: item?.descriptionEn ?? '',
  descriptionAr: item?.descriptionAr ?? '',
  price: item?.priceFils ? showMoney(item.priceFils) : '',
  oldPrice: item?.compareAtFils ? showMoney(item.compareAtFils) : '',
  stock: String(item?.stock ?? 0),
  lowStockAt: String(item?.lowStockAt ?? 5),
  isVisible: item?.isVisible ?? false,
  stagePosition: item?.stagePosition ?? null,
  hasPlaque: item?.hasPlaque ?? false,
  allergens: item?.allergens ?? [],
  weeks: String(item?.shelfLifeWeeks ?? ''),
  slug: item?.slug ?? '',
  photos: (item?.images ?? []).map(({ id, altEn, altAr }) => ({ id, altEn: altEn ?? '', altAr: altAr ?? '' })),
});
export type Fields = ReturnType<typeof fieldsOf>;
export type Change = (news: Partial<Fields>) => void;

/** Which of these fields differ from the others? */
export const changed = (some: Partial<Fields>, others: Fields): Partial<Fields> =>
  Object.fromEntries(
    Object.entries(some).filter(
      ([field, value]) => JSON.stringify(value) !== JSON.stringify(others[field as keyof Fields]),
    ),
  );

/** The names of the texts in admin.edit that say what to do */
type Advice = 'priceStep' | 'oldLower' | 'countBad' | 'weeksBad' | 'missing';
export type Wrong = Partial<Record<keyof Fields, Advice>>;

/** What is sent, and which fields are wrong. The server checks all of it again. */
export function read({ price, oldPrice, stock, lowStockAt, weeks, ...others }: Fields) {
  const wrong: Wrong = {};
  const take = (field: keyof Fields, number: number | null, advice: Advice) => {
    if (number === null) wrong[field] = advice;
    return number ?? 0;
  };
  const input = {
    ...others,
    priceFils: price.trim() ? take('price', readPrice(price), 'priceStep') : 0,
    compareAtFils: oldPrice.trim() ? take('oldPrice', readPrice(oldPrice), 'priceStep') : null,
    wanted: take('stock', readCount(stock), 'countBad'),
    lowStockAt: take('lowStockAt', readCount(lowStockAt), 'countBad'),
    shelfLifeWeeks: weeks.trim() ? take('weeks', readCount(weeks, 1, 99), 'weeksBad') : null,
  };
  const isOffer = input.compareAtFils !== null && !wrong.price && !wrong.oldPrice;
  if (isOffer && Number(input.compareAtFils) <= input.priceFils) wrong.oldPrice = 'oldLower';
  const missing = missingIn(input).filter((field) => field !== 'priceFils' || !wrong.price); // a wrong one is there
  if (input.isVisible && missing.length > 0) wrong.isVisible = 'missing';
  return { input, wrong, missing };
}
