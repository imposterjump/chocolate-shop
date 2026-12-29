import { useLocale, useTranslations } from 'next-intl';
import { mapLink } from '@/lib/map';
import { showPhone } from '@/lib/phone';
import type { FullOrder } from '@/server/queries/orders';

/** Where the order goes, and who it is for. Shown completely: whoever has the link has ordered. */
export function Goal({ order, hasMap }: { order: FullOrder; hasMap?: boolean }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const { branch, emirate, recipientName, recipientPhone, contactName, contactPhone } = order;
  const phone = (number: string) => (
    <bdi dir="ltr" className="whitespace-nowrap">
      {showPhone(number)}
    </bdi>
  );
  const place = branch
    ? {
        name: locale === 'ar' ? branch.nameAr : branch.nameEn,
        line: locale === 'ar' ? branch.addressAr : branch.addressEn,
      }
    : null;
  return (
    <>
      {place ? (
        <div>
          <p className="font-medium">{place.name}</p>
          <p>{place.line}</p>
          {hasMap && (
            <a href={mapLink(place.line)} target="_blank" rel="noreferrer" className="text-link mt-2">
              {t('do.map')}
            </a>
          )}
        </div>
      ) : (
        <div>
          <p className="font-medium">
            <bdi>{recipientName ?? contactName}</bdi>
          </p>
          <p>
            <bdi>{order.addressLine}</bdi>
          </p>
          <p>
            <bdi>{order.area}</bdi>
          </p>
          <p>{emirate && t(`emirate.${emirate}`)}</p>
          <p>{phone(recipientPhone ?? contactPhone)}</p>
          {order.driverNote && (
            <p className="mt-2">
              <bdi>{order.driverNote}</bdi>
            </p>
          )}
        </div>
      )}
      <div className="text-muted">
        {(branch || recipientName) && (
          <p>
            <bdi>{contactName}</bdi> {phone(contactPhone)}
          </p>
        )}
        <p>
          <bdi dir="ltr" className="break-all">
            {order.contactEmail}
          </bdi>
        </p>
      </div>
    </>
  );
}

/** How it is paid. Null: there is nothing to pay, or nothing any more. */
export function payWord({ totalFils, status, paymentMethod, paymentStatus, branchId }: FullOrder) {
  if (totalFils === 0 || status === 'CANCELLED') return null;
  if (paymentMethod === 'CARD') return paymentStatus === 'PAID' ? 'card' : 'open';
  return branchId ? 'cashPickup' : 'cash';
}
