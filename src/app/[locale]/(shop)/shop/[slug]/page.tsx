import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Choose } from '@/components/shop/item/choose';
import { Photos } from '@/components/shop/item/photos';
import { ProductData } from '@/components/shop/item/product-data';
import { Ready } from '@/components/shop/item/ready';
import { Refresh } from '@/components/shop/refresh';
import { Note } from '@/components/ui/note';
import { OptionRow } from '@/components/ui/option-row';
import { PhoneLink } from '@/components/ui/phone-link';
import { Price } from '@/components/ui/price';
import { clientTexts } from '@/i18n/client-texts';
import { MAX_QUANTITY, PIECES_PER_BOX } from '@/lib/limits';
import { whenText } from '@/lib/when';
import { joinWords } from '@/lib/words';
import { getExtras } from '@/server/queries/extras';
import { getSettings } from '@/server/queries/settings';
import { getItem } from '@/server/queries/shop';
import { getTimes } from '@/server/queries/times';
import { isRare, oldPriceOf } from '@/server/rules/shop';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const item = await getItem(slug);
  if (!item) notFound();
  const arabic = locale === 'ar';
  return { title: arabic ? item.nameAr : item.nameEn, description: arabic ? item.descriptionAr : item.descriptionEn };
}

export default async function ItemPage({ params }: Props) {
  const { slug } = await params;
  const item = await getItem(slug);
  if (!item) notFound();

  const now = new Date();
  const [t, locale, settings, times, allExtras] = await Promise.all([
    getTranslations(),
    getLocale(),
    getSettings(),
    getTimes(now),
    getExtras(),
  ]);
  const arabic = locale === 'ar';
  const name = arabic ? item.nameAr : item.nameEn;
  const text = arabic ? item.descriptionAr : item.descriptionEn;
  const photos = item.images.map(({ altEn, altAr, ...photo }) => ({
    ...photo,
    alt: (arabic ? altAr : altEn) || name,
  }));
  const extras = allExtras.map((extra) => ({
    id: extra.id,
    name: arabic ? extra.nameAr : extra.nameEn,
    priceFils: extra.priceFils,
    question: arabic ? extra.promptAr : extra.promptEn,
  }));

  const delivery = times.delivery.first;
  const pickup = times.pickup?.first;
  const isOpen = settings.acceptingOrders && Boolean(delivery || pickup);
  const canBeOrdered = isOpen && item.stock > 0;
  const early = (time: { from: Date; until: Date }) => t('item.early', { when: whenText(t, locale, time, now) });

  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'item')}>
      <div className="item">
        <Photos slug={slug} name={name} ground={item.ground} hasPlaque={item.hasPlaque} photos={photos} />
        <Choose
          id={item.id}
          stage={{ slug, photo: item.images[0] ?? null, ground: item.ground, hasPlaque: item.hasPlaque }}
          fils={item.priceFils}
          max={canBeOrdered ? Math.min(item.stock, MAX_QUANTITY) : 0}
          isRare={isRare(item)}
          extras={extras}
          giftHint={joinWords(
            [...(item.hasPlaque ? [t('item.plaque.short')] : []), ...extras.map((extra) => extra.name)],
            locale,
          )}
          contents={
            <p className="text-[.9375rem] text-muted">
              {item.allergens.length > 0 &&
                `${t('item.contains', {
                  list: joinWords(
                    item.allergens.map((allergen) => t(`common.allergen.${allergen}`)),
                    locale,
                  ),
                })} `}
              {item.shelfLifeWeeks ? t('item.best', { weeks: item.shelfLifeWeeks }) : t('item.keep')}
            </p>
          }
        >
          <div>
            <h1 className="display">{name}</h1>
            <p className="mt-3">{text}</p>
          </div>
          <div>
            <div className="border-hair border-b">
              <OptionRow
                label={t('item.box', { count: PIECES_PER_BOX })}
                hint={isRare(item) && <Note note={{ code: 'LEFT', count: item.stock }} />}
                end={
                  item.stock === 0 ? (
                    <Note note={{ code: 'SOLD_OUT' }} />
                  ) : (
                    <Price fils={item.priceFils} was={oldPriceOf(item)} />
                  )
                }
              />
            </div>
            {(item.stock > 0 || !isOpen) && (
              <p className="mt-3.5 font-medium">
                {!settings.acceptingOrders ? (
                  t('home.paused')
                ) : delivery ? (
                  `${t('common.when.ahead', { hours: settings.deliveryHoursAhead })} ${early(delivery)}`
                ) : pickup ? (
                  `${t('item.onlyPickup')} ${t('common.when.aheadPickup', { hours: settings.pickupHoursAhead })} ${early(pickup)}`
                ) : (
                  <>
                    {t('item.noDelivery')} <PhoneLink phone={settings.phone} />
                  </>
                )}
              </p>
            )}
          </div>
          {item.stock === 0 && isOpen && <Ready />}
        </Choose>
      </div>
      <ProductData name={name} text={text} photos={photos} fils={item.priceFils} canBeOrdered={canBeOrdered} />
      <Refresh />
    </NextIntlClientProvider>
  );
}
