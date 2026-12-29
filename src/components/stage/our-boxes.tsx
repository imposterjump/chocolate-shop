import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { getShop } from '@/server/queries/shop';
import { oldPriceOf, pickBoxes } from '@/server/rules/shop';
import { Boxes } from './boxes';
import { Stage } from './stage';

/** The boxes that take turns, with their own names and prices, or behind a slab with something more useful. */
export async function OurBoxes({ slab }: { slab?: ReactNode }) {
  const [t, locale, shop] = await Promise.all([getTranslations('home'), getLocale(), getShop()]);
  const arabic = locale === 'ar';
  const [first, ...others] = pickBoxes(shop).map((item) => {
    const [cover] = item.images;
    const photo = cover?.isCutout ? cover : undefined;
    const name = arabic ? item.nameAr : item.nameEn;
    return {
      slug: item.slug,
      name,
      text: arabic ? item.descriptionAr : item.descriptionEn,
      ground: item.ground,
      hasPlaque: item.hasPlaque,
      photo,
      alt: (arabic ? photo?.altAr : photo?.altEn) || name,
      price:
        item.stock === 0 ? (
          <Note note={{ code: 'SOLD_OUT' }} />
        ) : (
          <Price fils={item.priceFils} was={oldPriceOf(item)} />
        ),
    };
  });
  if (first) {
    const texts = { see: t('see'), label: t('turns.label'), stop: t('turns.stop'), start: t('turns.start') };
    return <Boxes slab={slab} boxes={[first, ...others]} texts={texts} />;
  }
  return (
    slab && (
      <Stage ground="PLAIN" hasPlaque={false}>
        {slab}
      </Stage>
    )
  );
}
