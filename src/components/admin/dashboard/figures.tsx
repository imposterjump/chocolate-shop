import { getTranslations } from 'next-intl/server';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { changeOf } from '@/lib/chart';
import { showCount } from '@/lib/digits';
import { placedIn } from '@/lib/order-desk';
import type { getFigures, Period } from '@/server/queries/reports';

type Props = { figures: Awaited<ReturnType<typeof getFigures>>; period: Period };

/** Four numbers, the sales larger than the others (FR-ADB-01). The whole card leads to the list behind its number. */
export async function Figures({ figures, period }: Props) {
  const t = await getTranslations('admin.dash');
  const { fils, before, orders, averageFils, clients, newClients } = figures;
  const change = changeOf(fils, before);
  const compared =
    change &&
    period !== 'all' &&
    t('compared', { ...change, percent: showCount(change.percent), before: t(`before.${period}`) });
  const cancelled = figures.inStatus('CANCELLED');
  const cards = [
    {
      name: t(`salesIn.${period}`),
      number: <Price fils={fils} isSum />,
      more: compared,
      path: placedIn(period, { sort: 'total' }),
    },
    {
      name: t('orders'),
      number: showCount(orders),
      more: cancelled > 0 && t('cancelled', { count: cancelled }),
      path: placedIn(period),
    },
    {
      isSlim: true,
      name: t('average'),
      number: <Price fils={averageFils} isSum />,
      path: placedIn(period, { sort: 'total' }),
    },
    {
      name: t('clients'),
      number: showCount(clients),
      more: period !== 'all' && newClients > 0 && t('newClients', { count: newClients }),
      path: '/admin/clients',
    },
  ];
  return (
    // key: the numbers of another time come in softly
    <dl key={period} className="figures">
      {cards.map(({ name, number, more, path, isSlim }) => (
        <div key={name} className={isSlim ? 'slim' : undefined}>
          <dt>
            <Link href={path} className="covers">
              {name}
            </Link>
          </dt>
          <dd>{number}</dd>
          {more && <dd>{more}</dd>}
        </div>
      ))}
    </dl>
  );
}
