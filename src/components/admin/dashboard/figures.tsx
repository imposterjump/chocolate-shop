import { getTranslations } from 'next-intl/server';
import { Price } from '@/components/ui/price';
import { showCount } from '@/lib/digits';
import type { getFigures } from '@/server/queries/reports';

/** The four plain numbers on top (FR-ADB-01). */
export async function Figures({ figures }: { figures: Awaited<ReturnType<typeof getFigures>> }) {
  const t = await getTranslations('admin.dash');
  const { today, fils, orders, averageFils, clients, newClients } = figures;
  return (
    <dl className="figures">
      <div>
        <dt>{t('today')}</dt>
        <dd>
          <Price fils={today.fils} isSum />
        </dd>
        <dd>{t('soFar', { count: today.orders })}</dd>
      </div>
      <div>
        <dt>{t('sales')}</dt>
        <dd>
          <Price fils={fils} isSum />
        </dd>
      </div>
      <div>
        <dt>{t('orders')}</dt>
        <dd>{showCount(orders)}</dd>
        {orders > 0 && <dd>{t.rich('average', { price: () => <Price fils={averageFils} isSum /> })}</dd>}
      </div>
      <div>
        <dt>{t('clients')}</dt>
        <dd>{showCount(clients)}</dd>
        {newClients > 0 && <dd>{t('newClients', { count: newClients })}</dd>}
      </div>
    </dl>
  );
}
