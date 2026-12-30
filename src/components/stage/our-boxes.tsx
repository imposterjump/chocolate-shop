import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { getShop } from '@/server/queries/shop';
import { oldPriceOf, pickBoxes } from '@/server/rules/shop';
import { Boxes } from './boxes';
import { Stage } from './stage';

type Props = {
  /** On top of their glass */
  row?: ReactNode;
  /** Something else instead of their names and prices: the choice of how to sign in */
  slab?: ReactNode;
};

/** The boxes that take turns. */
export async function OurBoxes({ row, slab }: Props) {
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
    return <Boxes row={row} slab={slab} boxes={[first, ...others]} texts={texts} />;
  }
  return (
    slab && (
      <Stage ground="PLAIN" hasPlaque={false}>
        {slab}
      </Stage>
    )
  );
}
