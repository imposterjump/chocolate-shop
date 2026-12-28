import { getLocale, getTranslations } from 'next-intl/server';
import { showMoney } from '@/lib/money';
import { listItems } from '@/server/queries/items';

// Only proves that everything fits together. Phase 1 builds the real home page.
export default async function Home() {
  const [t, locale, items] = await Promise.all([getTranslations(), getLocale(), listItems()]);
  const arabic = locale === 'ar';
  return (
    <main>
      <h1>{t('home.title')}</h1>
      <ul>
        {items.map(({ id, nameEn, nameAr, sizes, images: [cover] }) => (
          <li key={id}>
            {cover && (
              // biome-ignore lint/performance/noImgElement: thrown away in Phase 1, which brings the part Photo
              <img
                src={`/media/${cover.key}/480.webp`}
                alt={(arabic ? cover.altAr : cover.altEn) ?? ''}
                width={120}
                height={120}
              />
            )}
            {arabic ? nameAr : nameEn} {t('common.price.from')}{' '}
            <bdi dir="ltr">{showMoney(Math.min(...sizes.map((size) => size.priceFils)))}</bdi>
          </li>
        ))}
      </ul>
    </main>
  );
}
