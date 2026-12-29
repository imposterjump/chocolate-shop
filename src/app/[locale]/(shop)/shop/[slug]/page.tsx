import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Choose } from '@/components/shop/item/choose';
import { Photos } from '@/components/shop/item/photos';
import { Refresh } from '@/components/shop/refresh';
import { Note } from '@/components/ui/note';
import { OptionRow } from '@/components/ui/option-row';
import { Price } from '@/components/ui/price';
import { clientTexts } from '@/i18n/client-texts';
import { MAX_QUANTITY, PIECES_PER_BOX } from '@/lib/limits';
import { getSettings } from '@/server/queries/settings';
import { getItem } from '@/server/queries/shop';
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
  const { locale, slug } = await params;
  const [t, item, { deliveryHoursAhead }] = await Promise.all([getTranslations(), getItem(slug), getSettings()]);
  if (!item) notFound();

  const arabic = locale === 'ar';
  const name = arabic ? item.nameAr : item.nameEn;
  const photos = item.images.map(({ altEn, altAr, ...photo }) => ({
    ...photo,
    alt: (arabic ? altAr : altEn) || name,
  }));

  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'item')}>
      <div className="item">
        <Photos slug={slug} name={name} ground={item.ground} hasPlaque={item.hasPlaque} photos={photos} />
        <Choose fils={item.priceFils} max={Math.min(item.stock, MAX_QUANTITY)} isRare={isRare(item)}>
          <div>
            <h1 className="display">{name}</h1>
            <p className="mt-3">{arabic ? item.descriptionAr : item.descriptionEn}</p>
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
            <p className="mt-3.5 font-medium">{t('common.when.ahead', { hours: deliveryHoursAhead })}</p>
          </div>
        </Choose>
      </div>
      <Refresh />
    </NextIntlClientProvider>
  );
}
