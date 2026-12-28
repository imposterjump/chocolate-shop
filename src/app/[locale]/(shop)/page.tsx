import { getLocale, getTranslations } from 'next-intl/server';
import { Price } from '@/components/ui/price';
import { listItems } from '@/server/queries/items';

// Only proves that everything fits together. Phase 1 builds the real home page.
export default async function Home() {
  const [t, locale, items] = await Promise.all([getTranslations(), getLocale(), listItems()]);
  const arabic = locale === 'ar';
  return (
    <section id="all" className="page">
      <h1>{t('home.title')}</h1>
      <ul>
        {items.map(({ id, nameEn, nameAr, priceFils, images: [cover] }) => (
          <li key={id}>
            {cover && (
              // biome-ignore lint/performance/noImgElement: thrown away in Phase 1, which brings the part Photo
              <img
                src={`/media/${cover.key}/480.avif`}
                alt={(arabic ? cover.altAr : cover.altEn) ?? ''}
                width={120}
                height={120}
              />
            )}
            {arabic ? nameAr : nameEn} <Price fils={priceFils} />
          </li>
        ))}
      </ul>
    </section>
  );
}
