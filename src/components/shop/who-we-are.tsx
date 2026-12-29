import { getLocale, getTranslations } from 'next-intl/server';
import { Price } from '@/components/ui/price';
import { Emirate } from '@/generated/prisma/enums';
import { Link } from '@/i18n/navigation';
import { PIECES_PER_BOX } from '@/lib/limits';
import { joinWords } from '@/lib/words';
import { getBranches, getSettings } from '@/server/queries/settings';

/** What is in a box, where we bring it and what that costs, always as the owner has set it (FR-HOM-06). */
export async function WhoWeAre() {
  const [t, locale, settings, branches] = await Promise.all([
    getTranslations(),
    getLocale(),
    getSettings(),
    getBranches(),
  ]);
  const { emirates, deliveryFeeFils, freeDeliveryFromItems } = settings;
  const places = Object.values(Emirate).filter((place) => emirates.includes(place));
  const isFree = deliveryFeeFils === 0 || freeDeliveryFromItems <= 1;

  return (
    <section className="part who">
      <h2 className="display">{t('home.who.title')}</h2>
      <div>
        <p>
          {t('home.who.places', {
            pieces: PIECES_PER_BOX,
            places: joinWords(
              places.map((place) => t(`common.emirate.${place}`)),
              locale,
            ),
          })}
        </p>
        <p>
          {isFree
            ? t('home.who.free')
            : t.rich('home.who.fee', { price: () => <Price fils={deliveryFeeFils} />, count: freeDeliveryFromItems })}
        </p>
        {branches.length > 0 && <p>{t('home.who.pickup')}</p>}
        <p>
          <Link href="/about" className="text-link">
            {t('common.nav.about')}
          </Link>
        </p>
      </div>
    </section>
  );
}
