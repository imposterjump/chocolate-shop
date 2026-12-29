import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { TextPage } from '@/components/shop/text-page';
import { WhatsApp } from '@/components/shop/whatsapp';
import { PhoneLink } from '@/components/ui/phone-link';
import { Price } from '@/components/ui/price';
import { Emirate } from '@/generated/prisma/enums';
import { showClock } from '@/lib/dates';
import { mapLink } from '@/lib/map';
import { joinWords } from '@/lib/words';
import { getBranches, getSettings } from '@/server/queries/settings';
import { getWindows } from '@/server/queries/times';
import { openHours } from '@/server/rules/times';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale, settings] = await Promise.all([getTranslations('info.about'), getLocale(), getSettings()]);
  const [first] = (locale === 'ar' ? settings.aboutTextAr : settings.aboutTextEn).split('\n');
  return { title: t('title'), description: first };
}

export default async function About() {
  const [t, locale, settings, branches, windows] = await Promise.all([
    getTranslations(),
    getLocale(),
    getSettings(),
    getBranches(),
    getWindows(),
  ]);
  const arabic = locale === 'ar';
  const { deliveryFeeFils: fee, freeDeliveryFromItems: freeFrom } = settings;
  const places = Object.values(Emirate).filter((place) => settings.emirates.includes(place));
  const isFree = fee === 0 || freeFrom <= 1;

  return (
    <TextPage title={t('info.about.title')}>
      <div className="grid gap-3 text-lg">
        {(arabic ? settings.aboutTextAr : settings.aboutTextEn).split(/\s*\n\s*/).map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>

      <section>
        <h2 className="display">{t('info.about.delivery')}</h2>
        <dl className="facts">
          <Fact name={t('info.about.places')}>
            {joinWords(
              places.map((place) => t(`common.emirate.${place}`)),
              locale,
            )}
          </Fact>
          {settings.deliveryHoursAhead > 0 && (
            <Fact name={t('info.about.ahead')}>{t('info.about.aheadBy', { hours: settings.deliveryHoursAhead })}</Fact>
          )}
          <Fact name={t('info.about.fee')}>{isFree ? t('common.price.free') : <Price fils={fee} />}</Fact>
          {!isFree && <Fact name={t('info.about.free')}>{t('info.about.freeFrom', { count: freeFrom })}</Fact>}
          {windows.length > 0 && (
            <Fact name={t('info.about.times')}>
              {openHours(windows).map(({ from, until }) => (
                <span key={from} className="block">
                  {t('info.about.every', { from: showClock(from, locale), to: showClock(until, locale) })}
                </span>
              ))}
            </Fact>
          )}
        </dl>
        <p className="mt-4">{t('info.about.cool')}</p>
      </section>

      {branches.length > 0 && (
        <section>
          <h2 className="display">{t('info.about.pickup')}</h2>
          <p>{`${t('info.about.pickupFree')} ${t('common.when.aheadPickup', { hours: settings.pickupHoursAhead })}`}</p>
          <ul className="mt-4 grid gap-5">
            {branches.map((branch) => {
              const [name, address] = arabic ? [branch.nameAr, branch.addressAr] : [branch.nameEn, branch.addressEn];
              return (
                <li key={branch.id}>
                  <b className="font-medium">{name}</b>
                  <br />
                  {address}
                  <br />
                  <a href={mapLink(address)} target="_blank" rel="noreferrer" className="text-link mt-2">
                    {t('common.do.map')}
                    <span className="sr-only"> {name}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2 className="display">{t('info.about.talk')}</h2>
        <p className="flex flex-wrap gap-x-7 gap-y-4">
          <WhatsApp className="text-link" />
          <PhoneLink phone={settings.phone} />
        </p>
      </section>
    </TextPage>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
