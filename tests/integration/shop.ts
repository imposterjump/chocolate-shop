import type { Prisma } from '@/generated/prisma/client';
import { newKey } from '@/lib/key';
import type { CartLine } from '@/lib/types';
import { db } from '@/server/db';
import { haveSettings } from './settings';

// What the tests about ordering share. Each of them begins with an empty shop

/** 30 dirhams for a delivery, free from 4 items, with a tax number, and a ribbon at 10 and a card at 8. */
export async function givenShop(settings: Prisma.StoreSettingsUpdateInput = {}) {
  await db.order.deleteMany();
  await db.product.deleteMany();
  await db.extra.deleteMany();
  await db.discountCode.deleteMany();
  await db.customer.deleteMany();
  await haveSettings();
  await db.storeSettings.update({
    where: { id: 1 },
    data: {
      trn: '100000000000003',
      acceptingOrders: true,
      deliveryFeeFils: 3000,
      freeDeliveryFromItems: 4,
      ...settings,
    },
  });
  const ribbon = await db.extra.create({ data: { nameEn: 'Gift ribbon', nameAr: 'شريط هدية', priceFils: 1000 } });
  const card = await db.extra.create({
    data: { nameEn: 'Card', nameAr: 'بطاقة', priceFils: 800, position: 1, promptEn: 'What?', promptAr: 'ماذا؟' },
  });
  return { ribbon: ribbon.id, card: card.id };
}

/** The shop as every other test expects it. */
export async function closeShop() {
  await givenShop({ trn: null });
  await db.extra.deleteMany();
}

export const givenItem = (dirhams: number, more: Partial<Prisma.ProductUncheckedCreateInput> = {}) => {
  const slug = newKey();
  const texts = { nameEn: slug, nameAr: slug, descriptionEn: '', descriptionAr: '' };
  return db.product.create({
    data: { ...texts, slug, priceFils: dirhams * 100, stock: 10, isVisible: true, hasPlaque: true, ...more },
  });
};

export const givenCode = (code: string, more: Partial<Prisma.DiscountCodeUncheckedCreateInput> = {}) =>
  db.discountCode.create({ data: { code, type: 'PERCENT', value: 10, ...more } });

export const line = (item: { id: string }, quantity = 1, more: Partial<CartLine> = {}): CartLine => ({
  id: newKey(),
  productId: item.id,
  quantity,
  extras: [],
  ...more,
});
