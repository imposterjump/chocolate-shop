import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Grid } from '@/components/shop/grid';
import { Nothing } from '@/components/shop/nothing';
import { QuietRow } from '@/components/shop/order/quiet-row';
import { Refresh } from '@/components/shop/refresh';
import { WhoWeAre } from '@/components/shop/who-we-are';
import { OurBoxes } from '@/components/stage/our-boxes';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { getSettings, getShopName } from '@/server/queries/settings';
import { getShop } from '@/server/queries/shop';
import { pickBoxes, pickMore } from '@/server/rules/shop';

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
  const [t, title, shop, { acceptingOrders }] = await Promise.all([
    getTranslations(),
    getTitle(),
    getShop(),
    getSettings(),
  ]);
  const hasStage = pickBoxes(shop).length > 0;
  const more = pickMore(shop);

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <OurBoxes row={<QuietRow />} />
      <section className={hasStage ? 'part' : 'part mt-(--head)'}>
        {!acceptingOrders && <p className="mb-6 font-medium">{t('home.paused')}</p>}
        {shop.length === 0 && <Nothing />}
        {more.length > 0 && (
          <>
            <h2 className="display">{t('home.more')}</h2>
            <Grid items={more}>
              <li className="tile-all">
                <TextLink href="/shop">{t('common.do.seeAll')}</TextLink>
              </li>
            </Grid>
          </>
        )}
        {shop.length > 0 && more.length !== 1 && (
          <div className={`grid md:justify-start ${more.length > 0 ? 'mt-6 md:hidden' : ''}`}>
            <LinkButton href="/shop">{t('common.do.seeAll')}</LinkButton>
          </div>
        )}
      </section>
      <WhoWeAre />
      <Refresh />
    </>
  );
}
