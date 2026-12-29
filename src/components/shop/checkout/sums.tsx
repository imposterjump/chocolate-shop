import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import type { Quote } from '@/lib/types';

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <p className="flex justify-between gap-4">
    <span>{label}</span>
    <span>{children}</span>
  </p>
);

/** How the total is made up, told once and only here (FR-CHK-08). */
export function Sums({ quote, isPickup }: { quote?: Quote; isPickup: boolean }) {
  const t = useTranslations('checkout');
  const price = (fils?: number) =>
    fils === undefined ? <Skeleton className="inline-block h-4 w-12" /> : <Price fils={fils} />;
  return (
    <div className="grid gap-2">
      <Row label={t('sum.subtotal')}>{price(quote?.subtotalFils)}</Row>
      <Row label={t(isPickup ? 'way.pickup' : 'sum.delivery')}>{price(isPickup ? 0 : quote?.feeIfDeliveredFils)}</Row>
    </div>
  );
}
