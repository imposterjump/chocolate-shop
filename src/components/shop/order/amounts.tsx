import { getTranslations } from 'next-intl/server';
import { Price } from '@/components/ui/price';
import type { FullOrder } from '@/server/queries/orders';
import { getSettings } from '@/server/queries/settings';
import { Row } from '../row';

/** How the total of an order is made up, as it was when it was placed. */
export async function Amounts({ order }: { order: Omit<FullOrder, 'items' | 'events'> }) {
  const [t, { trn }] = await Promise.all([getTranslations(), getSettings()]);
  const { discountFils, discountCode, branchId, vatRateBps, vatFils } = order;
  return (
    <div className="grid gap-2">
      <Row label={t('checkout.sum.subtotal')}>
        <Price fils={order.subtotalFils} />
      </Row>
      {discountFils > 0 && (
        <Row
          label={
            <>
              {t('checkout.sum.discount')} <bdi>{discountCode}</bdi>
            </>
          }
        >
          <Price fils={-discountFils} />
        </Row>
      )}
      <Row label={t(branchId ? 'checkout.way.pickup' : 'checkout.sum.delivery')}>
        <Price fils={order.deliveryFeeFils} />
      </Row>
      <div className="mt-1 font-medium text-xl">
        <Row label={t('checkout.sum.total')}>
          <Price fils={order.totalFils} />
        </Row>
      </div>
      {trn && vatFils > 0 && (
        <Row label={t('order.receipt.vat', { rate: vatRateBps / 100 })}>
          <Price fils={vatFils} />
        </Row>
      )}
    </div>
  );
}
