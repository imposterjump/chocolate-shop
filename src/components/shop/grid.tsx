import { getLocale } from 'next-intl/server';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { getMostOrderedId, getShop } from '@/server/queries/shop';
import { noteFor, oldPriceOf } from '@/server/rules/shop';
import { Tile } from './tile';

/** All chocolates of the shop (FR-HOM-04). */
export async function Grid() {
  const [locale, shop, mostOrderedId] = await Promise.all([getLocale(), getShop(), getMostOrderedId()]);
  const arabic = locale === 'ar';
  const now = new Date();

  return (
    <ul className="tiles">
      {shop.map((item) => {
        const [cover] = item.images;
        const name = arabic ? item.nameAr : item.nameEn;
        const note = noteFor(item, now, mostOrderedId);
        const isSoldOut = note?.code === 'SOLD_OUT';
        return (
          <Tile
            key={item.id}
            slug={item.slug}
            name={name}
            ground={item.ground}
            photo={cover}
            alt={(arabic ? cover?.altAr : cover?.altEn) || name}
            isSoldOut={isSoldOut}
          >
            <p className="tile-price">
              {isSoldOut ? <Note note={note} /> : <Price fils={item.priceFils} was={oldPriceOf(item)} />}
            </p>
            {note && !isSoldOut && (
              <p className={note.code === 'LEFT' ? undefined : 'tile-tag'}>
                <Note note={note} />
              </p>
            )}
          </Tile>
        );
      })}
    </ul>
  );
}
