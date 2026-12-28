// biome-ignore-all lint/style/noJsxLiterals: style page, a tool for the team that is never online
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { Empty } from '@/components/ui/empty';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { Note } from '@/components/ui/note';
import { Photo } from '@/components/ui/photo';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import { env } from '@/lib/env';
import { getShop } from '@/server/queries/shop';
import { Buttons } from './buttons';
import { Choices } from './choices';
import { Grounds } from './grounds';
import { Overlays } from './overlays';
import { SampleTile } from './sample-tile';

export const metadata: Metadata = { title: 'Parts of the design' };

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ crash?: string }> };

/** Every part in every state, in both languages and modes. It grows with each task. ?crash=1 shows the error page. */
export default async function StylePage({ params, searchParams }: Props) {
  if (env.APP_ENV === 'production') notFound();
  if ((await searchParams).crash) throw new Error('Asked for, to see the error page');
  const arabic = (await params).locale === 'ar';
  const photo = (await getShop()).flatMap((item) => item.images)[0];

  return (
    <main>
      <div className="grid grid-cols-1 gap-16 px-(--gut) py-16">
        <h1 className="display [--fs:2.5rem]">{arabic ? 'أجزاء التصميم' : 'Parts of the design'}</h1>

        {photo && (
          <Part title="The moving ground, and the still gradients below">
            <Grounds photo={photo} />
          </Part>
        )}

        <Part title="Buttons and links">
          <Buttons
            main={arabic ? 'أضف إلى السلة' : 'Add to cart'}
            long={
              arabic
                ? 'أضف علبة المساء مع الشريط والبطاقة إلى سلة المشتريات الخاصة بك'
                : 'Add the Evening Box with its ribbon and card to your cart'
            }
          />
          <LinkButton href="/">{arabic ? 'إتمام الطلب' : 'Checkout'}</LinkButton>
          <LinkButton href="/" kind="quiet">
            {arabic ? 'العودة إلى السلة' : 'Back to cart'}
          </LinkButton>
          <TextLink href="/">{arabic ? 'تصفّح كل الشوكولاتة' : 'See all chocolates'}</TextLink>
        </Part>

        <Part title="Price: whole, with fils, thousands, offer, free">
          {[16500, 21275, 123450].map((fils) => (
            <p key={fils}>
              <Price fils={fils} />
            </p>
          ))}
          <p>
            <Price fils={13500} was={15000} />
          </p>
          <p className="font-medium text-[1.4rem]">
            <Price fils={16500} was={123450} />
          </p>
          <p>
            <Price fils={0} />
          </p>
        </Part>

        <Part title="Notes of a tile">
          <Note note={{ code: 'SOLD_OUT' }} />
          <Note note={{ code: 'LEFT', count: 2 }} />
          <Note note={{ code: 'NEW' }} />
          <Note note={{ code: 'MOST_ORDERED' }} />
        </Part>

        {photo && (
          <Part title="Photo: cut-out, with a background, small original, one that does not arrive">
            {[
              { name: 'cut-out', ...photo },
              { name: 'background', ...photo, isCutout: false },
              { name: 'small', ...photo, width: 700, height: 700 },
              { name: 'missing', ...photo, key: 'products/none' },
            ].map(({ name, ...sample }) => (
              <div key={name} className={`h-40 max-w-full bg-tile ${sample.isCutout ? 'w-40' : 'w-60'}`}>
                <Photo photo={sample} alt={name} sizes="240px" first={name === 'cut-out'} />
              </div>
            ))}
          </Part>
        )}

        <Part title="Choosing and typing">
          <Choices arabic={arabic} />
        </Part>

        <Part title="Dialog and short messages">
          <Overlays arabic={arabic} />
        </Part>

        <Part title="Loading">
          <Skeleton className="aspect-4/5 w-40" />
          <Skeleton className="h-6 w-60 max-w-full" />
        </Part>

        {photo && (
          <Part title="A piece that travels to its stage">
            <SampleTile photo={photo} />
          </Part>
        )}

        <Empty
          title={arabic ? 'سلتك فارغة' : 'Your cart is empty'}
          text={arabic ? 'علبة المساء بداية جميلة.' : 'The Evening Box is a good place to start.'}
        >
          <LinkButton href="/">{arabic ? 'تصفّح كل الشوكولاتة' : 'See all chocolates'}</LinkButton>
        </Empty>
      </div>

      <Bar>
        <p className="text-xl font-medium">
          <Price fils={21275} />
        </p>
        <Button>{arabic ? 'إتمام الطلب' : 'Checkout'}</Button>
      </Bar>
    </main>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5">
      <h2 dir="ltr" className="text-muted">
        {title}
      </h2>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">{children}</div>
    </section>
  );
}
