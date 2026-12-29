import { useTranslations } from 'next-intl';
import { Row } from '@/components/shop/row';
import { Price } from '@/components/ui/price';
import type { TeamOrder } from '@/server/queries/order-desk';

/** What the driver or the branch has to collect. */
export function Collect({ order: { totalFils, status, paymentMethod, paymentStatus } }: { order: TeamOrder }) {
  const t = useTranslations('admin');
  if (totalFils === 0 || status === 'CANCELLED' || status === 'AWAITING_PAYMENT') return null;
  if (paymentStatus === 'PAID') return <p>{t(paymentMethod === 'CARD' ? 'one.paid' : 'log.paid')}</p>;
  return (
    <div className="font-medium text-xl">
      <Row label={t('one.collect')}>
        <Price fils={totalFils} />
      </Row>
    </div>
  );
}
