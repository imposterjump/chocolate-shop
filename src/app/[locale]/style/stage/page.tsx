import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Footer } from '@/components/shop/footer';
import { Header } from '@/components/shop/header';
import { Piece } from '@/components/stage/piece';
import { Stage } from '@/components/stage/stage';
import { Travels } from '@/components/stage/travels';
import { Button } from '@/components/ui/button';
import { Ground } from '@/generated/prisma/enums';
import { env } from '@/lib/env';
import { getShop } from '@/server/queries/shop';

export const metadata: Metadata = { title: 'The stage' };

type Props = { searchParams: Promise<{ ground?: string; photo?: string; paper?: string }> };

/** The complete frame of the shop around one stage. ?ground=RASPBERRY, ?photo=own with its own background or none, ?paper=1 no stage. */
export default async function StageSample({ searchParams }: Props) {
  if (env.APP_ENV === 'production') notFound();
  const wanted = await searchParams;
  const ground = Object.values(Ground).find((name) => name === wanted.ground) ?? 'PLAIN';
  const [photo] = (await getShop()).find((item) => item.ground === ground)?.images ?? [];
  const t = await getTranslations('home.welcome');
  return (
    <>
      <Header all />
      <main>
        {wanted.paper ? (
          <div className="page h-svh">
            <h1 className="display [--fs:2.3rem]">{t('title')}</h1>
          </div>
        ) : (
          <Stage ground={ground} hasPlaque>
            {photo && wanted.photo !== 'none' && (
              <Travels slug="sample">
                <Piece photo={{ ...photo, isCutout: wanted.photo !== 'own' }} alt="" first />
              </Travels>
            )}
            <div className="slab slab-side">
              <h1 className="display [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">{t('title')}</h1>
              <p className="mt-2 max-w-[36ch] md:mt-3.5 low:hidden">{t('text')}</p>
              <div className="mt-4.5 grid gap-2.5 sm:max-md:grid-cols-3 md:mt-7 low:*:min-h-12">
                <Button kind="quiet">{t('google')}</Button>
                <Button kind="quiet">{t('apple')}</Button>
                <Button>{t('guest')}</Button>
              </div>
            </div>
          </Stage>
        )}
      </main>
      <Footer all />
    </>
  );
}
