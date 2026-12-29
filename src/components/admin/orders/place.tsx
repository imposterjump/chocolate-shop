import { useLocale, useTranslations } from 'next-intl';
import { PhoneLink } from '@/components/ui/phone-link';
import { nameIn } from '@/lib/item';
import { mapLink } from '@/lib/map';
import type { TeamOrder } from '@/server/queries/order-desk';

/** Where the order goes. For a pickup only the name of the branch, large: the kitchen brings it there. */
export function Place({ order }: { order: TeamOrder }) {
  const t = useTranslations();
  const locale = useLocale();
  const { branch, emirate, area, addressLine, driverNote, recipientName, recipientPhone } = order;
  if (branch) {
    return (
      <div>
        <h2>{t('admin.one.pickup')}</h2>
        <p className="display [--fs:1.6rem]">{nameIn(locale, branch, '')}</p>
        <p>{locale === 'ar' ? branch.addressAr : branch.addressEn}</p>
      </div>
    );
  }
  const city = emirate && t(`common.emirate.${emirate}`);
  return (
    <div className="wrap-anywhere">
      <h2>{t('admin.one.to')}</h2>
      {recipientName && (
        <p>
          <bdi>{t('admin.one.receives', { name: recipientName })}</bdi>
          <br />
          {recipientPhone && <PhoneLink phone={recipientPhone} />}
        </p>
      )}
      <p>
        <bdi>{addressLine}</bdi>
      </p>
      <p>
        <bdi>{area}</bdi>
      </p>
      <p>{city}</p>
      <a
        href={mapLink([addressLine, area, city].filter(Boolean).join(', '))}
        target="_blank"
        rel="noreferrer"
        className="text-link mt-1"
      >
        {t('common.do.map')}
      </a>
      {driverNote && (
        <>
          <p className="text-muted mt-3 text-sm">{t('admin.one.note')}</p>
          <p dir="auto" className="whitespace-pre-wrap">
            {driverNote}
          </p>
        </>
      )}
    </div>
  );
}
