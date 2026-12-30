import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Buy } from '@/components/shop/list/buy';
import { Entry } from '@/components/shop/list/entry';
import { WayOn } from '@/components/shop/list/way-on';
import { Nothing } from '@/components/shop/nothing';
import { Refresh } from '@/components/shop/refresh';
import { Soon } from '@/components/shop/soon';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { clientTexts } from '@/i18n/client-texts';
import { MAX_QUANTITY, PIECES_PER_BOX } from '@/lib/limits';
import { getSettings } from '@/server/queries/settings';
import { getMostOrderedId, getShop } from '@/server/queries/shop';
import { getTimes } from '@/server/queries/times';
import { isRare, noteFor, oldPriceOf } from '@/server/rules/shop';
import { isOpen } from '@/server/rules/times';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t('list.title'), description: t('home.metaText') };
}

/** All chocolates, like a printed card. Whoever knows them fills the cart without opening one (FR-LST-01 to 03). */
export default async function ShopPage() {
  const now = new Date();
  const [t, locale, shop, settings, times, mostOrderedId] = await Promise.all([
    getTranslations(),
    getLocale(),
    getShop(),
    getSettings(),
    getTimes(now),
    getMostOrderedId(),
  ]);
  const arabic = locale === 'ar';
  const canOrder = isOpen(settings, times);

  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'item', 'cart', 'list')}>
      <div className="list-head">
        <h1 className="display">{t('list.title')}</h1>
        {shop.length === 0 ? (
          <Nothing />
        ) : (
          <p className="wrap-anywhere">
            {t('list.box', { count: PIECES_PER_BOX })} <Soon settings={settings} times={times} now={now} isShort />
          </p>
        )}
      </div>
      <ul className="list">
        {shop.map((item, index) => {
          const { id, slug, ground, hasPlaque, priceFils, stock } = item;
          const [photo] = item.images;
          const name = arabic ? item.nameAr : item.nameEn;
          const note = noteFor(item, now, mostOrderedId);
          return (
            <Entry
              key={id}
              slug={slug}
              name={name}
              ground={ground}
              photo={photo}
              alt={(arabic ? photo?.altAr : photo?.altEn) || name}
              isSoldOut={stock === 0}
              isFirst={index < 3}
            >
              <p>{arabic ? item.descriptionAr : item.descriptionEn}</p>
              {note && stock > 0 && (
                <p className="note">
                  <Note note={note} />
                </p>
              )}
              <div>
                <span>
                  <Price fils={priceFils} was={oldPriceOf(item)} />
                </span>
                {stock === 0 && <Note note={{ code: 'SOLD_OUT' }} />}
                {stock > 0 && canOrder && (
                  <Buy
                    id={id}
                    name={name}
                    fils={priceFils}
                    max={Math.min(stock, MAX_QUANTITY)}
                    isRare={isRare(item)}
                    stage={{ slug, photo: photo ?? null, ground, hasPlaque }}
                  />
                )}
              </div>
            </Entry>
          );
        })}
      </ul>
      {shop.length > 0 && <p className="list-end">{t('list.open')}</p>}
      <WayOn />
      <Refresh />
    </NextIntlClientProvider>
  );
}
