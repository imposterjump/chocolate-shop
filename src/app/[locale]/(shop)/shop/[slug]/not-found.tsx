import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Grid } from '@/components/shop/grid';
import { LinkButton } from '@/components/ui/link-button';
import { getShop } from '@/server/queries/shop';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('item.gone');
  return { title: t('title') };
}

/** Hidden, removed or never there: whoever has an old link finds the others instead. */
export default async function Gone() {
  const [t, shop] = await Promise.all([getTranslations(), getShop()]);
  return (
    <section className="part mt-(--head)">
      <h1 className="display">{t('item.gone.title')}</h1>
      {shop.length > 0 ? (
        <>
          <h2 className="mt-3">{t('item.gone.text')}</h2>
          <Grid items={shop} />
        </>
      ) : (
        <div className="mt-6">
          <LinkButton href="/shop">{t('common.do.seeAll')}</LinkButton>
        </div>
      )}
    </section>
  );
}
