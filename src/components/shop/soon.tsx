import { getLocale, getTranslations } from 'next-intl/server';
import { PhoneLink } from '@/components/ui/phone-link';
import { whenText } from '@/lib/when';
import type { getSettings } from '@/server/queries/settings';
import type { getTimes } from '@/server/queries/times';

type Props = {
  settings: Awaited<ReturnType<typeof getSettings>>;
  times: Awaited<ReturnType<typeof getTimes>>;
  now: Date;
  /** Above the list: when, and not how long it takes at least */
  isShort?: boolean;
};

/** When an order of now can arrive, or why there can be none. */
export async function Soon({ settings, times: { delivery, pickup }, now, isShort }: Props) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  if (!settings.acceptingOrders) return t('home.paused');
  if (delivery.first) {
    const when = whenText(t, locale, delivery.first, now);
    if (isShort) return t('list.early', { when });
    return `${t('common.when.ahead', { hours: settings.deliveryHoursAhead })} ${t('item.early', { when })}`;
  }
  if (pickup?.first) {
    const early = t('item.early', { when: whenText(t, locale, pickup.first, now) });
    return `${t('item.onlyPickup')} ${t('common.when.aheadPickup', { hours: settings.pickupHoursAhead })} ${early}`;
  }
  return (
    <>
      {t('item.noDelivery')} <PhoneLink phone={settings.phone} />
    </>
  );
}
