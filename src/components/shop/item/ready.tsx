import { getLocale, getTranslations } from 'next-intl/server';
import { Photo } from '@/components/ui/photo';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { getShop } from '@/server/queries/shop';

/** When a chocolate is sold out: up to three others that can be ordered now. */
export async function Ready() {
  const [t, locale, shop] = await Promise.all([getTranslations('item'), getLocale(), getShop()]);
  const ready = shop.filter(({ stock }) => stock > 0).slice(0, 3);
  if (ready.length === 0) return null;
  const arabic = locale === 'ar';
  return (
    <div>
      <p className="font-medium">{t('soldOut')}</p>
      <ul className="mt-3 grid grid-cols-3 gap-3">
        {ready.map(({ id, slug, images: [cover], priceFils, ...item }) => (
          <li key={id} className="relative flex flex-col text-[.9375rem]">
            <div className="aspect-square">{cover && <Photo photo={cover} alt="" sizes="130px" />}</div>
            <Link href={`/shop/${slug}`} className="font-medium leading-snug after:absolute after:inset-0">
              {arabic ? item.nameAr : item.nameEn}
            </Link>
            <p className="mt-auto pt-0.5">
              <Price fils={priceFils} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
