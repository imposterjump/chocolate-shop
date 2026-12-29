import { missingIn, readCount, readPrice } from '@/lib/item';
import { showMoney } from '@/lib/money';
import type { PhotoInfo } from '@/lib/photo';
import type { ErrorCode } from '@/lib/result';
import type { ItemToEdit } from '@/server/queries/items';

export type PhotoField = {
  key: string; // stays the same from choosing a file to saving
  id: string; // empty until the file has arrived
  altEn: string;
  altAr: string;
  info?: PhotoInfo;
  /** On its way, alone or to take the place of the photo that is seen. With `lost` it waits for "Try again" */
  upload?: { file: File; percent: number; lost?: ErrorCode };
};

export const infoOf = ({ key, width, height, blurDataUrl, isCutout }: PhotoInfo): PhotoInfo => ({
  key,
  width,
  height,
  blurDataUrl,
  isCutout,
});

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
  photos: (item?.images ?? []).map(
    (row): PhotoField => ({
      key: row.id,
      id: row.id,
      altEn: row.altEn ?? '',
      altAr: row.altAr ?? '',
      info: infoOf(row),
    }),
  ),
});
export type Fields = ReturnType<typeof fieldsOf>;
/** Without its upload: the old photo stays, a new one was never there. */
export const giveUp = (one: PhotoField): PhotoField[] => (one.id ? [{ ...one, upload: undefined }] : []);
/** What can be kept for later. A file that is on its way cannot. */
export const atRest = ({ photos, ...others }: Partial<Fields>): Partial<Fields> =>
  photos ? { ...others, photos: photos.flatMap(giveUp) } : others;

export type Change = (news: Partial<Fields>) => void;

/** Which of these fields differ from the others? */
export const changed = (some: Partial<Fields>, others: Fields): Partial<Fields> =>
  Object.fromEntries(
    Object.entries(some).filter(
      ([field, value]) => JSON.stringify(value) !== JSON.stringify(others[field as keyof Fields]),
    ),
  );

/** The names of the texts in admin.edit that say what to do */
type Advice = 'priceStep' | 'oldLower' | 'countBad' | 'weeksBad' | 'missing' | 'needed';
export type Wrong = Partial<Record<Exclude<keyof Fields, 'photos'>, Advice>> & { photos?: true };

/** What is sent, and which fields are wrong. The server checks all of it again. */
export function read({ price, oldPrice, stock, lowStockAt, weeks, photos, ...others }: Fields) {
  const wrong: Wrong = {};
  const take = (field: keyof Omit<Fields, 'photos'>, number: number | null, advice: Advice) => {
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
    photos: photos.map(({ id, altEn, altAr }) => ({ id, altEn, altAr })),
  };
  const isOffer = input.compareAtFils !== null && !wrong.price && !wrong.oldPrice;
  if (isOffer && Number(input.compareAtFils) <= input.priceFils) wrong.oldPrice = 'oldLower';
  const missing = missingIn(input).filter((field) => field !== 'priceFils' || !wrong.price); // a wrong one is there
  if (input.isVisible && missing.length > 0) {
    wrong.isVisible = 'missing';
    for (const field of missing) wrong[field === 'priceFils' ? 'price' : field] = 'needed';
  }
  if (photos.some(({ upload }) => upload)) wrong.photos = true; // not there: sent again or given up before saving
  return { input, wrong, missing };
}
