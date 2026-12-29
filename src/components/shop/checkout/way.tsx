import { useTranslations } from 'next-intl';
import { OptionRow, Options } from '@/components/ui/option-row';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import type { Part } from './part';

/** "Delivery or pickup?" The first question, because everything after it depends on it (FR-CHK-16). */
export function Way({ draft, change, fee }: Part & { fee?: number }) {
  const t = useTranslations('checkout.way');
  const option = (isPickup: boolean, fils?: number) => (
    <OptionRow
      type="radio"
      name="way"
      label={t(isPickup ? 'pickup' : 'delivery')}
      end={fils === undefined ? <Skeleton className="inline-block h-4 w-9" /> : <Price fils={fils} />}
      checked={draft.isPickup === isPickup}
      onChange={() => change({ isPickup })}
    />
  );
  return (
    <Options question={<h2 className="display">{t('title')}</h2>} cells>
      {option(false, fee)}
      {option(true, 0)}
    </Options>
  );
}
