import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Refresh } from '@/components/shop/refresh';
import { WhatsApp } from '@/components/shop/whatsapp';
import { Boxes } from '@/components/stage/boxes';
import { Empty } from '@/components/ui/empty';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { getShopName } from '@/server/queries/settings';
import { getShop } from '@/server/queries/shop';
import { oldPriceOf, pickBoxes } from '@/server/rules/shop';

/** The title for browsers and search engines, and the first line for screen readers: "LAYL: Chocolate …" */
async function getTitle() {
  const [t, name] = await Promise.all([getTranslations('home'), getShopName()]);
  return `${name}: ${t('metaTitle')}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, title] = await Promise.all([getTranslations('home'), getTitle()]);
  return { title: { absolute: title }, description: t('metaText') };
}

export default async function Home() {
  const [t, title, locale, shop] = await Promise.all([getTranslations('home'), getTitle(), getLocale(), getShop()]);
  const arabic = locale === 'ar';
  const priceOf = (item: (typeof shop)[number]) =>
    item.stock === 0 ? <Note note={{ code: 'SOLD_OUT' }} /> : <Price fils={item.priceFils} was={oldPriceOf(item)} />;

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
      price: priceOf(item),
    };
  });

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {first && (
        <Boxes
          boxes={[first, ...others]}
          texts={{ see: t('see'), label: t('turns.label'), stop: t('turns.stop'), start: t('turns.start') }}
        />
      )}
      {/* Only until P2B-02 builds the grid */}
      <section id="all" className="page">
        <h2 className="display mb-6 [--fs:2.3rem]">{t('title')}</h2>
        {shop.length === 0 && (
          <Empty title={t('empty')}>
            <WhatsApp className="text-link" />
          </Empty>
        )}
        <ul>
          {shop.map((item) => (
            <li key={item.id} className="flex items-center border-line border-t py-1">
              <Link href={`/shop/${item.slug}`} className="me-auto min-h-11 content-center">
                {arabic ? item.nameAr : item.nameEn}
              </Link>
              <p>{priceOf(item)}</p>
            </li>
          ))}
        </ul>
      </section>
      <Refresh />
    </>
  );
}
