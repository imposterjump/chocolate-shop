import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { Grid } from '@/components/shop/grid';
import { Running } from '@/components/shop/order/running';
import { Refresh } from '@/components/shop/refresh';
import { WhatsApp } from '@/components/shop/whatsapp';
import { WhoWeAre } from '@/components/shop/who-we-are';
import { Boxes } from '@/components/stage/boxes';
import { Stage } from '@/components/stage/stage';
import { Empty } from '@/components/ui/empty';
import { Note } from '@/components/ui/note';
import { Price } from '@/components/ui/price';
import { getRunningOrder } from '@/server/queries/orders';
import { getSettings, getShopName } from '@/server/queries/settings';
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
  const token = (await cookies()).get('last_order')?.value;
  const [t, title, locale, shop, { acceptingOrders }, order] = await Promise.all([
    getTranslations('home'),
    getTitle(),
    getLocale(),
    getShop(),
    getSettings(),
    token ? getRunningOrder(token, new Date()) : null,
  ]);
  const running = order && <Running order={order} />;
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

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {first ? (
        <Boxes
          slab={running}
          boxes={[first, ...others]}
          texts={{ see: t('see'), label: t('turns.label'), stop: t('turns.stop'), start: t('turns.start') }}
        />
      ) : (
        running && (
          <Stage ground="PLAIN" hasPlaque={false}>
            {running}
          </Stage>
        )
      )}
      <section id="all" className={first || running ? 'part scroll-mt-(--roof)' : 'part mt-(--head)'}>
        {!acceptingOrders && <p className="mb-6 font-medium">{t('paused')}</p>}
        <h2 className="display">{t('title')}</h2>
        {shop.length > 0 ? (
          <Grid />
        ) : (
          <div className="mt-6">
            <Empty title={t('empty')}>
              <WhatsApp className="text-link" />
            </Empty>
          </div>
        )}
      </section>
      <WhoWeAre />
      <Refresh />
    </>
  );
}
