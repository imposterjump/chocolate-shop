import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { Welcome } from '@/components/shop/entry/welcome';
import { WelcomeBack } from '@/components/shop/entry/welcome-back';
import { Grid } from '@/components/shop/grid';
import { Nothing } from '@/components/shop/nothing';
import { Running } from '@/components/shop/order/running';
import { Refresh } from '@/components/shop/refresh';
import { WhoWeAre } from '@/components/shop/who-we-are';
import { OurBoxes } from '@/components/stage/our-boxes';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { ENTRY } from '@/lib/entry';
import { getLastOrder, getRunningOrder } from '@/server/queries/orders';
import { signInWays } from '@/server/queries/providers';
import { getSettings, getShopName } from '@/server/queries/settings';
import { getShop } from '@/server/queries/shop';
import { pickBoxes, pickMore } from '@/server/rules/shop';
import { currentUser, isCustomer } from '@/server/session';

/** The title for browsers and search engines, and the first line for screen readers: "LAYL: Chocolate …" */
async function getTitle() {
  const [t, name] = await Promise.all([getTranslations('home'), getShopName()]);
  return `${name}: ${t('metaTitle')}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, title] = await Promise.all([getTranslations('home'), getTitle()]);
  return { title: { absolute: title }, description: t('metaText') };
}

export default async function Home({ searchParams }: PageProps<'/[locale]'>) {
  const [kept, { error }] = await Promise.all([cookies(), searchParams]);
  const token = kept.get('last_order')?.value;
  const user = await currentUser();
  const me = isCustomer(user) ? user : undefined;
  const [t, title, shop, { acceptingOrders }, order, last] = await Promise.all([
    getTranslations(),
    getTitle(),
    getShop(),
    getSettings(),
    getRunningOrder({ userId: me?.id, token }, new Date()),
    kept.has('greeted') ? null : getLastOrder(me ? { userId: me.id } : { token }),
  ]);
  const isNew = !user && !kept.has(ENTRY.name) && signInWays().length > 0;
  const slab = order ? (
    <Running order={order} />
  ) : isNew || (error && !user) ? (
    <Welcome next="/" isBack={error !== undefined} />
  ) : (
    last && <WelcomeBack order={last} user={me} />
  );
  const hasStage = slab || pickBoxes(shop).length > 0;
  const more = pickMore(shop);

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <OurBoxes slab={slab || undefined} />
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
